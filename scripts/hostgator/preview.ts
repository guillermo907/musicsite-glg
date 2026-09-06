import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";

import { normalizeSiteContent } from "../../src/lib/content-normalizer";
import {
  buildThemeHistory,
  restoreStockTheme,
  restoreThemeFromHistory,
} from "../../src/lib/theme-history";
import {
  DEFAULT_SITE_THEME,
  normalizeThemeForStorage,
  publicThemeCssVariables,
} from "../../src/lib/theme-contrast";
import type { SiteContent, SiteTheme, ThemeRevision } from "../../src/lib/types";

const mimeTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

const root = resolve(process.cwd(), "dist/hostgator/stage/public_html");
const dataPath = resolve(process.cwd(), "data/site-content.json");
const port = Number(process.env.HOSTGATOR_PREVIEW_PORT ?? 8767);
const publicContentDelayMs = Math.max(
  0,
  Number(process.env.HOSTGATOR_PREVIEW_CONTENT_DELAY_MS ?? 0) || 0,
);
const useStaleThemeFixture =
  process.env.HOSTGATOR_PREVIEW_STALE_THEME_FIXTURE === "1";
let content: SiteContent;
let history: ThemeRevision[];

function send(
  response: ServerResponse,
  status: number,
  body: string | Buffer,
  contentType: string,
) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": contentType,
  });
  response.end(body);
}

function json(response: ServerResponse, value: unknown, status = 200) {
  send(response, status, JSON.stringify(value), "application/json; charset=utf-8");
}

async function jsonBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function themeCss(theme: SiteTheme) {
  const declarations = Object.entries(publicThemeCssVariables(theme))
    .map(([property, value]) => `  ${property}: ${value};`)
    .join("\n");
  return `/* Local verified-build preview. */\nhtml:root {\n${declarations}\n}\n`;
}

function wait(milliseconds: number) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds));
}

async function serveStatic(pathname: string, response: ServerResponse) {
  const requested = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
  const file = resolve(root, `.${decodeURIComponent(requested)}`);
  const insideRoot = relative(root, file);
  if (insideRoot.startsWith("..") || insideRoot.includes("\0")) {
    send(response, 403, "Forbidden", "text/plain; charset=utf-8");
    return;
  }

  try {
    const details = await stat(file);
    const finalFile = details.isDirectory() ? resolve(file, "index.html") : file;
    const body = await readFile(finalFile);
    send(
      response,
      200,
      body,
      mimeTypes[extname(finalFile).toLowerCase()] ?? "application/octet-stream",
    );
  } catch {
    send(response, 404, "Not found", "text/plain; charset=utf-8");
  }
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const method = request.method ?? "GET";
  const pathname = new URL(request.url ?? "/", `http://127.0.0.1:${port}`).pathname;

  if (method === "GET" && pathname === "/api/public/content") {
    if (publicContentDelayMs > 0) await wait(publicContentDelayMs);
    const publicContent = { ...content };
    delete publicContent.themeHistory;
    json(response, {
      content: publicContent,
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    return;
  }
  if (method === "GET" && pathname === "/api/public/theme.css") {
    send(
      response,
      200,
      themeCss(useStaleThemeFixture ? DEFAULT_SITE_THEME : content.theme),
      "text/css; charset=utf-8",
    );
    return;
  }
  if (method === "GET" && pathname === "/api/auth/session") {
    json(response, {
      authenticated: true,
      csrfToken: "local-preview-token",
      user: { email: "preview@example.test" },
    });
    return;
  }
  if (method === "GET" && pathname === "/api/admin/media") {
    json(response, { media: [] });
    return;
  }
  if ((method === "POST" || method === "PUT") && pathname === "/api/admin/content") {
    const payload = await jsonBody(request);
    const candidate =
      payload && typeof payload === "object" && "content" in payload
        ? (payload as { content: unknown }).content
        : payload;
    const normalized = normalizeSiteContent(candidate);
    content = {
      ...normalized,
      theme: content.theme,
      themeHistory: history,
    };
    json(response, {
      ok: true,
      message: "Content saved in the local verified-build preview.",
      content,
    });
    return;
  }
  if ((method === "PUT" || method === "PATCH") && pathname === "/api/admin/theme") {
    const payload = await jsonBody(request);
    const next = normalizeThemeForStorage(payload.theme);
    history = buildThemeHistory(history, content.theme, next);
    content = { ...content, theme: next, themeHistory: history };
    json(response, {
      ok: true,
      message: "Saved in the local verified-build preview.",
      content,
      theme: next,
      themeHistory: history,
    });
    return;
  }
  if (method === "POST" && pathname === "/api/admin/theme/restore") {
    const payload = await jsonBody(request);
    const restored = restoreThemeFromHistory(
      content.theme,
      history,
      String(payload.revisionId ?? ""),
    );
    if (!restored) {
      json(response, { error: "Theme revision not found." }, 404);
      return;
    }
    content = { ...content, ...restored };
    history = restored.themeHistory;
    json(response, { ok: true, ...restored });
    return;
  }
  if (method === "POST" && pathname === "/api/admin/theme/stock") {
    const restored = restoreStockTheme(content.theme, history);
    content = {
      ...content,
      theme: restored.theme,
      themeHistory: restored.themeHistory,
    };
    history = restored.themeHistory;
    json(response, { ok: true, ...restored });
    return;
  }

  await serveStatic(pathname, response);
}

async function main() {
  content = normalizeSiteContent(JSON.parse(await readFile(dataPath, "utf8")));
  history = content.themeHistory ?? [];
  const server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      console.error(error);
      json(response, { error: "Local preview request failed." }, 500);
    });
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(`Verified HostGator build preview: http://127.0.0.1:${port}/`);
    console.log(`Theme Studio: http://127.0.0.1:${port}/admin/`);
  });
}

void main();
