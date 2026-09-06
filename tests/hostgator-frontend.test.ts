import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { defaultContent } from "../src/lib/default-content";
import {
  createPendingRuntimeContentState,
  resolveFallbackRuntimeContentState,
  resolveSavedRuntimeContentState,
} from "../src/lib/runtime-content-state";
import {
  hostgatorApiUrl,
  loadAdminSession,
  loadBootstrappedPublicContent,
  loadPublicContent,
  saveAdminContent,
} from "../src/lib/hostgator-api";

test("HostGator API paths remain same-origin by default", () => {
  assert.equal(hostgatorApiUrl("public/content"), "/api/public/content");
  assert.equal(hostgatorApiUrl("/analytics/track"), "/api/analytics/track");
});

test("ordinary public content loads same-origin with fresh response semantics", async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; init?: RequestInit }> = [];

  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), init });
    return Response.json({ content: defaultContent });
  };

  try {
    await loadPublicContent();
    assert.equal(requests.length, 1);
    assert.equal(requests[0]?.url, "/api/public/content");
    assert.equal(requests[0]?.init?.credentials, "same-origin");
    assert.equal(requests[0]?.init?.cache, "no-store");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("the head bootstrap response is consumed without a duplicate content fetch", async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let fetchCount = 0;
  const savedContent = {
    ...defaultContent,
    heroText: "SAVED CONTENT MUST BE FIRST",
  };

  globalThis.fetch = async () => {
    fetchCount += 1;
    throw new Error("a duplicate request was issued");
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      __GL_PUBLIC_CONTENT_BOOTSTRAP__: {
        request: Promise.resolve({ content: savedContent }),
        startedAt: Date.now(),
        url: "/api/public/content",
      },
    },
  });

  try {
    const content = await loadBootstrappedPublicContent();
    assert.equal(content.heroText, "SAVED CONTENT MUST BE FIRST");
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  }
});

test("aborting one bootstrap consumer does not cancel or refetch the shared request", async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let resolveBootstrap: ((payload: unknown) => void) | undefined;
  const bootstrapRequest = new Promise<unknown>((resolve) => {
    resolveBootstrap = resolve;
  });
  let fetchCount = 0;

  globalThis.fetch = async () => {
    fetchCount += 1;
    throw new Error("a duplicate request was issued");
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      __GL_PUBLIC_CONTENT_BOOTSTRAP__: {
        request: bootstrapRequest,
        startedAt: Date.now(),
        url: "/api/public/content",
      },
    },
  });

  try {
    const controller = new AbortController();
    const abandonedConsumer = loadBootstrappedPublicContent(controller.signal);
    const liveConsumer = loadBootstrappedPublicContent();
    controller.abort();
    await assert.rejects(abandonedConsumer, { name: "AbortError" });

    resolveBootstrap?.({
      content: { ...defaultContent, heroText: "SHARED SAVED RESPONSE" },
    });
    assert.equal((await liveConsumer).heroText, "SHARED SAVED RESPONSE");
    assert.equal(fetchCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  }
});

test("runtime content state keeps delayed responses neutral and settles to saved or finite fallback", async () => {
  const pending = createPendingRuntimeContentState();
  let finishRequest: ((content: typeof defaultContent) => void) | undefined;
  const delayedContent = new Promise<typeof defaultContent>((resolve) => {
    finishRequest = resolve;
  });
  const savedContent = {
    ...defaultContent,
    heroText: "THIS SAVED COPY IS THE FIRST PUBLIC COPY",
  };

  const settleSaved = delayedContent.then(resolveSavedRuntimeContentState);
  await Promise.resolve();
  assert.deepEqual(pending, { status: "pending", content: null });

  finishRequest?.(savedContent);
  const saved = await settleSaved;
  assert.equal(saved.status, "saved");
  assert.equal(saved.content?.heroText, "THIS SAVED COPY IS THE FIRST PUBLIC COPY");

  const fallback = resolveFallbackRuntimeContentState(defaultContent);
  assert.equal(fallback.status, "fallback");
  assert.equal(fallback.content?.analytics.trackingEnabled, false);
});

test("analytics can only inherit opt-in from successfully loaded saved content", () => {
  const pending = createPendingRuntimeContentState();
  const fallback = resolveFallbackRuntimeContentState({
    ...defaultContent,
    analytics: { trackingEnabled: true },
  });
  const saved = resolveSavedRuntimeContentState({
    ...defaultContent,
    analytics: { trackingEnabled: true },
  });

  assert.equal(pending.content, null);
  assert.equal(fallback.content?.analytics.trackingEnabled, false);
  assert.equal(saved.content?.analytics.trackingEnabled, true);
});

test("runtime content preserves saved media ordering", async () => {
  const originalFetch = globalThis.fetch;
  const reversedVideos = [...defaultContent.videos].reverse();

  globalThis.fetch = async () =>
    Response.json({
      content: {
        ...defaultContent,
        videos: reversedVideos,
      },
    });

  try {
    const content = await loadPublicContent();
    assert.deepEqual(
      content.videos.map((video) => video.id),
      reversedVideos.map((video) => video.id),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("admin mutations reuse the session CSRF token", async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; init?: RequestInit }> = [];

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, init });
    if (url.endsWith("/auth/session")) {
      return Response.json({
        authenticated: true,
        user: { email: "admin@example.com" },
        csrfToken: "test-csrf",
      });
    }
    return Response.json({ ok: true, message: "saved", content: defaultContent });
  };

  try {
    const session = await loadAdminSession();
    assert.equal(session.authenticated, true);
    assert.equal(session.email, "admin@example.com");

    await saveAdminContent(defaultContent);
    const saveRequest = requests.at(-1);
    assert.equal(saveRequest?.url, "/api/admin/content");
    assert.equal(saveRequest?.init?.method, "POST");
    assert.equal(new Headers(saveRequest?.init?.headers).get("X-CSRF-Token"), "test-csrf");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("static entrypoints and client components do not import Node auth or Server Actions", async () => {
  const files = [
    "src/app/page.tsx",
    "src/app/events/page.tsx",
    "src/app/lessons/page.tsx",
    "src/app/admin/page.tsx",
    "src/app/admin/login/page.tsx",
    "src/components/admin/admin-dashboard.tsx",
    "src/components/admin/theme-studio.tsx",
    "src/components/admin/analytics-dashboard.tsx",
    "src/components/auth/login-panel.tsx",
  ];
  const sources = await Promise.all(files.map((file) => readFile(file, "utf8")));

  for (const source of sources) {
    assert.doesNotMatch(source, /next-auth|@\/auth|@\/app\/actions/);
  }
  assert.match(sources[0], /RuntimeSitePage/);
  assert.match(sources[3], /HostgatorAdminGate/);
});

test("public routes enforce the saved-content-before-render contract", async () => {
  const [layout, runtimePage, homeRoute, eventsRoute, lessonsRoute] = await Promise.all([
    readFile("src/app/layout.tsx", "utf8"),
    readFile("src/components/hostgator/runtime-site-page.tsx", "utf8"),
    readFile("src/app/page.tsx", "utf8"),
    readFile("src/app/events/page.tsx", "utf8"),
    readFile("src/app/lessons/page.tsx", "utf8"),
  ]);

  assert.match(
    layout,
    /<head>[\s\S]*?id="public-content-bootstrap"[\s\S]*?<\/head>/,
  );
  assert.match(layout, /data-runtime-content-state="pending"/);
  assert.match(runtimePage, /createPendingRuntimeContentState/);
  assert.match(runtimePage, /runtimeContent\.status === "pending"/);
  assert.match(runtimePage, /data-runtime-content-state="pending"/);
  assert.match(runtimePage, /resolveSavedRuntimeContentState\(nextContent\)/);
  assert.match(
    runtimePage,
    /applyRuntimeThemeVariables\(nextContent\.theme\)[\s\S]*?runtimeContentReady = "true"[\s\S]*?setRuntimeContent\(resolved\)/,
  );
  assert.match(runtimePage, /loadPublicContent\(requestController\.signal\)/);
  assert.match(runtimePage, /retryDelay/);
  assert.doesNotMatch(runtimePage, /defaultContent|resolveFallbackRuntimeContentState/);
  assert.doesNotMatch(homeRoute, /defaultContent|initialContent/);
  assert.doesNotMatch(eventsRoute, /initialContent/);
  assert.doesNotMatch(lessonsRoute, /initialContent/);
  assert.match(layout, /path!=="\/lessons"/);
});

test("search metadata uses the production domain and exposes public discovery routes", async () => {
  const [{ PUBLIC_SITE_URL }, { default: robots }, { default: sitemap }] =
    await Promise.all([
      import("../src/lib/public-site-url"),
      import("../src/app/robots"),
      import("../src/app/sitemap"),
    ]);

  assert.equal(PUBLIC_SITE_URL, "https://guillermolopez-music.com");
  assert.equal(robots().sitemap, `${PUBLIC_SITE_URL}/sitemap.xml`);
  assert.deepEqual(
    sitemap().map((entry) => entry.url),
    [
      `${PUBLIC_SITE_URL}/`,
      `${PUBLIC_SITE_URL}/events/`,
      `${PUBLIC_SITE_URL}/lessons/`,
    ],
  );
});
