import type { ShowcaseVideo, VideoContextLink } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function safeText(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function safeAssetUrl(value: unknown) {
  const url = safeText(value);

  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("..")) {
    return url;
  }

  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function safeExternalUrl(value: unknown) {
  const url = safeText(value);

  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function normalizeContextLinks(value: unknown): VideoContextLink[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();

  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];

    const label = safeText(entry.label);
    const url = safeExternalUrl(entry.url);

    if (!label || !url || seen.has(url)) return [];

    seen.add(url);
    return [{ label, url }];
  });
}

function safeId(value: unknown, fallback: string) {
  const normalized = safeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized || fallback;
}

export function getYouTubeVideoId(url: string) {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const isYouTube = hostname === "youtube.com" || hostname.endsWith(".youtube.com");
    let videoId = "";

    if (hostname === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (isYouTube) {
      const segments = parsed.pathname.split("/").filter(Boolean);
      videoId = parsed.searchParams.get("v") ??
        (["embed", "shorts", "live"].includes(segments[0]) ? segments[1] ?? "" : "");
    }

    return /^[a-zA-Z0-9_-]{6,20}$/.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

export function getYouTubeStartSeconds(url: string) {
  try {
    const parsed = new URL(url);
    const rawStart = parsed.searchParams.get("t") ?? parsed.searchParams.get("start");

    if (!rawStart) return 0;

    const plainSeconds = Number.parseInt(rawStart.replace("s", ""), 10);
    return Number.isFinite(plainSeconds) ? Math.max(0, plainSeconds) : 0;
  } catch {
    return 0;
  }
}

export function getYouTubeEmbedUrl(url: string) {
  const videoId = getYouTubeVideoId(url);

  if (!videoId) return null;

  const params = new URLSearchParams({
    controls: "1",
    rel: "0",
    modestbranding: "1",
    playsinline: "1"
  });
  const start = getYouTubeStartSeconds(url);

  if (start > 0) params.set("start", String(start));

  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function isSafeMp4Url(url: string) {
  const safe = safeAssetUrl(url);
  return Boolean(safe && /\.mp4(?:$|[?#])/i.test(safe));
}

export function createLegacyShowcaseVideo(
  title: string,
  description: string,
  url: string
): ShowcaseVideo[] {
  const sourceType = getYouTubeVideoId(url) ? "youtube" : "mp4";

  if (sourceType === "youtube" || isSafeMp4Url(url)) {
    return [{
      id: "legacy-featured",
      sourceType,
      eyebrow: "Featured performance",
      duration: "",
      title,
      description,
      url,
      poster: "",
      contextLabel: "",
      contextUrl: "",
      contextLinks: []
    }];
  }

  return [];
}

export function normalizeShowcaseVideos(
  value: unknown,
  fallback: ShowcaseVideo[]
): ShowcaseVideo[] {
  if (!Array.isArray(value)) {
    return fallback.map((video) => ({
      ...video,
      contextLinks: video.contextLinks.map((link) => ({ ...link }))
    }));
  }

  const ids = new Set<string>();

  return value.flatMap((entry, index) => {
    if (!isRecord(entry)) return [];

    const url = safeText(entry.url);
    const inferredType = getYouTubeVideoId(url) ? "youtube" : "mp4";
    const sourceType = entry.sourceType === "youtube" || entry.sourceType === "mp4"
      ? entry.sourceType
      : inferredType;
    const validSource = sourceType === "youtube"
      ? Boolean(getYouTubeVideoId(url))
      : isSafeMp4Url(url);

    if (!validSource) return [];

    const baseId = safeId(entry.id, `video-${index + 1}`);
    let id = baseId;
    let suffix = 2;

    while (ids.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }

    ids.add(id);

    return [{
      id,
      sourceType,
      eyebrow: safeText(entry.eyebrow, "Performance"),
      duration: safeText(entry.duration),
      title: safeText(entry.title, `Performance ${index + 1}`),
      description: safeText(entry.description),
      url: sourceType === "mp4" ? safeAssetUrl(url) : url,
      poster: safeAssetUrl(entry.poster),
      contextLabel: safeText(entry.contextLabel),
      contextUrl: safeExternalUrl(entry.contextUrl),
      contextLinks: normalizeContextLinks(entry.contextLinks)
    }];
  });
}

export function getVideoContextLinks(video: ShowcaseVideo): VideoContextLink[] {
  const links: VideoContextLink[] = [];
  const seen = new Set<string>();
  const primaryUrl = safeExternalUrl(video.contextUrl);

  if (video.contextLabel.trim() && primaryUrl) {
    links.push({ label: video.contextLabel.trim(), url: primaryUrl });
    seen.add(primaryUrl);
  }

  for (const link of normalizeContextLinks(video.contextLinks)) {
    if (seen.has(link.url)) continue;
    links.push(link);
    seen.add(link.url);
  }

  return links;
}
