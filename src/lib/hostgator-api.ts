import { normalizeSiteContent } from "./content-normalizer";
import type { AdminMediaAsset } from "./admin-media-types";
import type { SiteContent, SiteTheme, ThemeRevision } from "./types";

export type AdminSession = {
  authenticated: boolean;
  email: string | null;
};

export type HostgatorSaveResult = {
  ok: boolean;
  message: string;
  content?: SiteContent;
  theme?: SiteTheme;
  themeHistory?: ThemeRevision[];
  enabled?: boolean;
};

type JsonRecord = Record<string, unknown>;

type PublicContentBootstrap = {
  request: Promise<unknown>;
  startedAt: number;
  url: string;
};

declare global {
  interface Window {
    __GL_PUBLIC_CONTENT_BOOTSTRAP__?: PublicContentBootstrap;
  }
}

const API_BASE = (
  process.env.NEXT_PUBLIC_HOSTGATOR_API_BASE ??
  process.env.NEXT_PUBLIC_HOSTGATOR_API_BASE_URL ??
  "/api"
)
  .trim()
  .replace(/\/$/, "");

let csrfToken = "";
let fallbackPublicContentRequest: Promise<SiteContent> | null = null;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function hostgatorApiUrl(pathname: string): string {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${API_BASE}${path}`;
}

async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) return {};
  return response.json().catch(() => ({}));
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (!isRecord(payload)) return fallback;
  const message = payload.error ?? payload.message;
  return typeof message === "string" && message.trim() ? message : fallback;
}

async function apiRequest(
  pathname: string,
  init: RequestInit = {},
  fallbackError = "The request could not be completed.",
): Promise<unknown> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (method !== "GET" && method !== "HEAD" && csrfToken) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(hostgatorApiUrl(pathname), {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  const payload = await readJson(response);

  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("gl-admin-session-expired"));
    }
    throw new Error(getErrorMessage(payload, fallbackError));
  }

  if (isRecord(payload) && typeof payload.csrfToken === "string") {
    csrfToken = payload.csrfToken;
  }
  return payload;
}

export async function loadPublicContent(signal?: AbortSignal): Promise<SiteContent> {
  const payload = await apiRequest(
    "/public/content",
    { signal },
    "The latest site content could not be loaded.",
  );
  const raw = isRecord(payload) && "content" in payload ? payload.content : payload;
  return normalizeSiteContent(raw);
}

function consumeWithAbort<T>(request: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return request;
  if (signal.aborted) {
    return Promise.reject(new DOMException("The request was aborted.", "AbortError"));
  }

  return new Promise<T>((resolve, reject) => {
    const handleAbort = () => {
      reject(new DOMException("The request was aborted.", "AbortError"));
    };

    signal.addEventListener("abort", handleAbort, { once: true });
    request.then(
      (value) => {
        signal.removeEventListener("abort", handleAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", handleAbort);
        reject(error);
      },
    );
  });
}

/**
 * Reuses the parsed public-content request started in the document head. The
 * shared request is intentionally independent of any component lifecycle;
 * each consumer gets its own abort wrapper, which keeps React Strict Mode from
 * cancelling the request and issuing a duplicate.
 */
export async function loadBootstrappedPublicContent(
  signal?: AbortSignal,
): Promise<SiteContent> {
  const bootstrap =
    typeof window === "undefined"
      ? undefined
      : window.__GL_PUBLIC_CONTENT_BOOTSTRAP__;

  if (!bootstrap) {
    if (!fallbackPublicContentRequest) {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 10_000);
      const request = loadPublicContent(controller.signal).finally(() => {
        window.clearTimeout(timeoutId);
      });
      // React Strict Mode may briefly leave this promise without a consumer.
      request.catch(() => {
        fallbackPublicContentRequest = null;
      });
      fallbackPublicContentRequest = request;
    }

    return consumeWithAbort(fallbackPublicContentRequest, signal);
  }

  const payload = await consumeWithAbort(bootstrap.request, signal);
  const raw = isRecord(payload) && "content" in payload ? payload.content : payload;
  return normalizeSiteContent(raw);
}

export async function loadAdminSession(signal?: AbortSignal): Promise<AdminSession> {
  const payload = await apiRequest(
    "/auth/session",
    { signal },
    "The admin session could not be verified.",
  );
  if (!isRecord(payload)) return { authenticated: false, email: null };

  const user = isRecord(payload.user) ? payload.user : {};
  const email = typeof user.email === "string"
    ? user.email
    : typeof payload.email === "string"
      ? payload.email
      : null;
  return {
    authenticated: payload.authenticated === true || payload.ok === true,
    email,
  };
}

export function beginAdminLogin(callbackUrl = "/admin/"): void {
  const callback = callbackUrl.startsWith("/") ? callbackUrl : "/admin/";
  window.location.assign(
    `${hostgatorApiUrl("/auth/google")}?callbackUrl=${encodeURIComponent(callback)}`,
  );
}

export async function logoutAdmin(): Promise<void> {
  await apiRequest(
    "/auth/logout",
    { method: "POST", body: JSON.stringify({}) },
    "The admin session could not be closed.",
  );
  window.location.assign("/admin/login/");
}

function parseSaveResult(payload: unknown, fallback: string): HostgatorSaveResult {
  if (!isRecord(payload)) return { ok: true, message: fallback };
  return {
    ok: payload.ok !== false,
    message: typeof payload.message === "string" ? payload.message : fallback,
    content: payload.content ? normalizeSiteContent(payload.content) : undefined,
    theme: isRecord(payload.theme) ? (payload.theme as SiteTheme) : undefined,
    themeHistory: Array.isArray(payload.themeHistory)
      ? (payload.themeHistory as ThemeRevision[])
      : undefined,
    enabled: typeof payload.enabled === "boolean" ? payload.enabled : undefined,
  };
}

export async function saveAdminContent(content: SiteContent): Promise<HostgatorSaveResult> {
  const payload = await apiRequest(
    "/admin/content",
    { method: "POST", body: JSON.stringify({ content }) },
    "Content could not be saved.",
  );
  const result = parseSaveResult(payload, "Content saved and published.");
  if (!result.content) result.content = normalizeSiteContent(content);
  return result;
}

export async function saveAdminTheme(theme: SiteTheme): Promise<HostgatorSaveResult> {
  const payload = await apiRequest(
    "/admin/theme",
    { method: "PUT", body: JSON.stringify({ theme }) },
    "Theme could not be saved.",
  );
  return parseSaveResult(payload, "Theme saved and published.");
}

export async function restoreAdminTheme(revisionId: string): Promise<HostgatorSaveResult> {
  const payload = await apiRequest(
    "/admin/theme/restore",
    { method: "POST", body: JSON.stringify({ revisionId }) },
    "Theme revision could not be restored.",
  );
  return parseSaveResult(payload, "Theme revision restored.");
}

export async function restoreAdminStockTheme(): Promise<HostgatorSaveResult> {
  const payload = await apiRequest(
    "/admin/theme/stock",
    { method: "POST", body: JSON.stringify({}) },
    "The stock theme could not be restored.",
  );
  return parseSaveResult(payload, "Stock theme restored.");
}

export async function setAdminAnalyticsTracking(
  enabled: boolean,
): Promise<HostgatorSaveResult> {
  const payload = await apiRequest(
    "/admin/analytics/settings",
    { method: "PATCH", body: JSON.stringify({ enabled }) },
    "Analytics tracking could not be updated.",
  );
  const result = parseSaveResult(
    payload,
    enabled ? "Analytics tracking is active." : "Analytics tracking is off.",
  );
  result.enabled ??= enabled;
  return result;
}

export async function loadAdminAnalytics(
  startDate: string,
  endDate: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const query = new URLSearchParams({ startDate, endDate });
  return apiRequest(
    `/admin/analytics?${query}`,
    { signal },
    "Analytics data could not be loaded. Please try again.",
  );
}

export async function loadHostgatorMedia(): Promise<AdminMediaAsset[]> {
  const payload = await apiRequest(
    "/admin/media",
    {},
    "Media library could not be loaded.",
  );
  if (!isRecord(payload) || !Array.isArray(payload.media)) return [];
  return payload.media as AdminMediaAsset[];
}

export function uploadHostgatorMedia(
  file: File,
  onProgress: (percentage: number) => void,
): Promise<AdminMediaAsset> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const formData = new FormData();
    formData.set("file", file);

    request.open("POST", hostgatorApiUrl("/admin/media"));
    request.responseType = "json";
    request.withCredentials = true;
    if (csrfToken) request.setRequestHeader("X-CSRF-Token", csrfToken);
    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    });
    request.addEventListener("load", () => {
      const payload = (request.response ?? {}) as JsonRecord;
      if (request.status >= 200 && request.status < 300 && isRecord(payload.media)) {
        onProgress(100);
        resolve(payload.media as AdminMediaAsset);
        return;
      }
      reject(new Error(getErrorMessage(payload, "Upload failed. Your draft was not changed.")));
    });
    request.addEventListener("error", () => {
      reject(new Error("Upload failed. Check your connection and try again."));
    });
    request.addEventListener("abort", () => {
      reject(new Error("Upload cancelled. Your draft was not changed."));
    });
    request.send(formData);
  });
}
