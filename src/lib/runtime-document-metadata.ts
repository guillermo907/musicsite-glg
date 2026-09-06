import type { SiteContent } from "./types";

export type RuntimePublicPage = "home" | "events" | "lessons";

const eventsDescription =
  "Live guitar for hotels, restaurants, weddings, private events, and stage performances.";
const lessonsDescription =
  "Private guitar lessons in technique, harmony, improvisation, repertoire, and rhythm.";

export function runtimeDocumentTitle(
  content: SiteContent,
  page: RuntimePublicPage,
): string {
  const siteTitle = content.siteTitle.trim() || "Guillermo Lopez Guitar";
  if (page === "events") return `Events | ${siteTitle}`;
  if (page === "lessons") return `Guitar Lessons | ${siteTitle}`;
  return content.seo.title.trim() || siteTitle;
}

export function runtimeDocumentDescription(
  content: SiteContent,
  page: RuntimePublicPage,
): string {
  if (page === "events") return eventsDescription;
  if (page === "lessons") return lessonsDescription;
  return content.seo.description.trim();
}

function setMetaContent(selector: string, content: string) {
  document.head
    .querySelector<HTMLMetaElement>(selector)
    ?.setAttribute("content", content);
}

/** Keep browser-tab and share metadata aligned with the authoritative saved payload. */
export function applyRuntimeDocumentMetadata(
  content: SiteContent,
  page: RuntimePublicPage,
): void {
  const title = runtimeDocumentTitle(content, page);
  const description = runtimeDocumentDescription(content, page);
  document.title = title;
  setMetaContent('meta[name="description"]', description);
  setMetaContent('meta[property="og:title"]', title);
  setMetaContent('meta[property="og:description"]', description);
  setMetaContent('meta[name="twitter:title"]', title);
  setMetaContent('meta[name="twitter:description"]', description);
  document.documentElement.dataset.runtimeMetadataReady = "true";
}
