import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { defaultContent } from "../src/lib/default-content";
import {
  hostgatorApiUrl,
  loadAdminSession,
  loadPublicContent,
  saveAdminContent,
} from "../src/lib/hostgator-api";

test("HostGator API paths remain same-origin by default", () => {
  assert.equal(hostgatorApiUrl("public/content"), "/api/public/content");
  assert.equal(hostgatorApiUrl("/analytics/track"), "/api/analytics/track");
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
  assert.match(sources[2], /HostgatorAdminGate/);
});
