import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { head, put } from "@vercel/blob";
import { defaultContent } from "./default-content";
import { normalizeThemeHistory } from "./theme-history";
import { normalizeThemeForStorage } from "./theme-contrast";
import { createLegacyShowcaseVideo, normalizeShowcaseVideos } from "./video";
import { normalizeWhatsAppUrl } from "./contact";
import type { ShowcaseVideo, SiteContent, SiteTheme, ThemeRevision } from "./types";
import { usesVercelBlobStorage } from "./storage-driver";

const blobKey = "site-content.json";
const currentVideoShowcaseVersion = 5;
const versionTwoVideoIds = new Set([
  "jazzual-chameleon",
  "jazzual-smooth-operator",
  "jazzual-live-blues"
]);
const versionFiveVideoIds = new Set([
  "guillermo-freedom-chaser",
  "guillermo-the-way-you-look-tonight"
]);
const versionTwoDescriptions: Record<string, readonly string[]> = {
  "jazzual-sheriff": [
    "Jazzual reshapes the familiar reggae pulse through an elastic ensemble dialogue: guitar, bass, saxophone, and drums listening forward together.",
    "Jazzual transforma el pulso conocido del reggae en un diálogo elástico: guitarra, bajo, saxofón y batería escuchando hacia delante."
  ],
  "jazzual-bass-day": [
    "A longer live set where the guitar shares the center with saxophone and rhythm section, moving between arranged passages and spontaneous response.",
    "Un set extendido donde la guitarra comparte el centro con saxofón y sección rítmica, entre pasajes arreglados y respuesta espontánea."
  ],
  "eryka-lua-alicia-keys": [
    "A vocal-led performance with Eryka Lua, supported by warm electric-guitar phrasing that leaves the melody room to breathe.",
    "Una interpretación guiada por la voz de Eryka Lua, sostenida por una guitarra eléctrica cálida que deja respirar la melodía."
  ],
  "jazzual-chameleon": [
    "A compact live take built on a deep funk pocket, with the guitar shaping rhythmic space and answering the ensemble in real time.",
    "Una toma compacta construida sobre un pulso funk profundo, con la guitarra abriendo espacio rítmico y respondiendo al ensamble en tiempo real."
  ],
  "jazzual-smooth-operator": [
    "A restrained live arrangement with clean guitar phrasing, a steady pulse, and the understated atmosphere of a late-night set.",
    "Un arreglo en vivo contenido, con fraseo limpio de guitarra, pulso estable y la atmósfera discreta de un set nocturno."
  ],
  "jazzual-live-blues": [
    "An extended blues performance where the guitar moves from conversational comping into a more open, expressive live statement.",
    "Un blues extendido donde la guitarra pasa del acompañamiento conversacional a una declaración en vivo más abierta y expresiva."
  ]
};

function appendVersionTwoVideos(
  videos: ShowcaseVideo[],
  defaults: ShowcaseVideo[],
  shouldMigrate: boolean
) {
  if (!shouldMigrate) return videos;

  const existingIds = new Set(videos.map((video) => video.id));
  const additions = defaults.filter(
    (video) => versionTwoVideoIds.has(video.id) && !existingIds.has(video.id)
  );

  return [...videos, ...additions.map((video) => ({ ...video }))];
}

function appendVersionFiveVideos(
  videos: ShowcaseVideo[],
  defaults: ShowcaseVideo[],
  shouldMigrate: boolean
) {
  if (!shouldMigrate) return videos;

  const existingIds = new Set(videos.map((video) => video.id));
  const additions = defaults.filter(
    (video) => versionFiveVideoIds.has(video.id) && !existingIds.has(video.id)
  );

  return [...videos, ...additions.map((video) => ({
    ...video,
    contextLinks: video.contextLinks.map((link) => ({ ...link }))
  }))];
}

function upgradeVersionThreeVideoCopy(
  videos: ShowcaseVideo[],
  defaults: ShowcaseVideo[],
  shouldMigrate: boolean
) {
  if (!shouldMigrate) return videos;

  const defaultsById = new Map(defaults.map((video) => [video.id, video]));

  return videos.map((video) => {
    const replacement = defaultsById.get(video.id);
    const knownPreviousDescriptions = versionTwoDescriptions[video.id];

    if (!replacement || !knownPreviousDescriptions?.includes(video.description)) return video;

    return { ...video, description: replacement.description };
  });
}

function upgradeVersionFourVideoCredits(
  videos: ShowcaseVideo[],
  defaults: ShowcaseVideo[],
  shouldMigrate: boolean
) {
  if (!shouldMigrate) return videos;

  const defaultsById = new Map(defaults.map((video) => [video.id, video]));

  return videos.map((video) => {
    const replacement = defaultsById.get(video.id);

    if (!replacement) return video;

    const seen = new Set(video.contextLinks.map((link) => link.url));
    const additions = replacement.contextLinks.filter((link) => !seen.has(link.url));

    return {
      ...video,
      contextLabel: video.contextLabel || replacement.contextLabel,
      contextUrl: video.contextUrl || replacement.contextUrl,
      contextLinks: [
        ...video.contextLinks,
        ...additions.map((link) => ({ ...link }))
      ]
    };
  });
}

function getContentPath() {
  const configuredPath = process.env.SITE_CONTENT_FILE?.trim();
  return configuredPath
    ? path.resolve(configuredPath)
    : path.join(process.cwd(), "data", "site-content.json");
}

function shouldUseBlobStorage() {
  return usesVercelBlobStorage();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function safeSocialUrl(value: unknown) {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function normalizeSocialLinks(value: unknown): SiteContent["socialLinks"] {
  const raw = isRecord(value) ? value : {};
  const legacyPlaceholders = new Set([
    "https://instagram.com/",
    "https://www.instagram.com/",
    "https://spotify.com/",
    "https://www.spotify.com/"
  ]);
  const normalize = (entry: unknown) => {
    const url = safeSocialUrl(entry);
    return legacyPlaceholders.has(url) ? "" : url;
  };

  return {
    instagram: normalize(raw.instagram ?? defaultContent.socialLinks.instagram),
    facebook: normalize(raw.facebook ?? defaultContent.socialLinks.facebook),
    youtube: normalize(raw.youtube ?? defaultContent.socialLinks.youtube),
    spotify: normalize(raw.spotify ?? defaultContent.socialLinks.spotify),
    whatsapp: normalizeWhatsAppUrl(raw.whatsapp) || defaultContent.socialLinks.whatsapp
  };
}

export function normalizeSiteContent(value: unknown): SiteContent {
  const raw = isRecord(value) ? (value as Partial<SiteContent>) : {};
  const rawTheme: Record<string, unknown> = isRecord(raw.theme) ? raw.theme : {};
  const rawLight: Record<string, unknown> = isRecord(rawTheme.light) ? rawTheme.light : {};
  const savedVideoShowcaseVersion =
    typeof raw.videoShowcaseVersion === "number" && Number.isFinite(raw.videoShowcaseVersion)
      ? raw.videoShowcaseVersion
      : 1;
  const hasCustomLegacyVideo =
    typeof raw.videoUrl === "string" && raw.videoUrl !== defaultContent.videoUrl;
  const rootVideoFallback = hasCustomLegacyVideo
    ? createLegacyShowcaseVideo(
        typeof raw.videoTitle === "string" ? raw.videoTitle : defaultContent.videoTitle,
        typeof raw.videoText === "string" ? raw.videoText : defaultContent.videoText,
        raw.videoUrl ?? ""
      )
    : defaultContent.videos;
  const normalizedVideos = normalizeShowcaseVideos(raw.videos, rootVideoFallback);
  const videos = appendVersionFiveVideos(
    upgradeVersionFourVideoCredits(
      upgradeVersionThreeVideoCopy(
        appendVersionTwoVideos(
          normalizedVideos,
          defaultContent.videos,
          savedVideoShowcaseVersion < 2 && Array.isArray(raw.videos) && raw.videos.length > 0
        ),
        defaultContent.videos,
        savedVideoShowcaseVersion < 3
      ),
      defaultContent.videos,
      savedVideoShowcaseVersion < 4
    ),
    defaultContent.videos,
    savedVideoShowcaseVersion < 5 && !hasCustomLegacyVideo
  );
  const rawLocales = isRecord(raw.locales) ? raw.locales : {};
  const locales: SiteContent["locales"] = {
    ...defaultContent.locales,
    ...Object.fromEntries(
      Object.entries(rawLocales).map(([locale, copy]) => {
        const localeDefaults = defaultContent.locales?.[locale as keyof typeof defaultContent.locales];
        const rawCopy = isRecord(copy) ? copy : {};
        const customLegacyLocaleVideo =
          typeof rawCopy.videoUrl === "string" && rawCopy.videoUrl !== localeDefaults?.videoUrl;
        const localizedFallback = customLegacyLocaleVideo
          ? createLegacyShowcaseVideo(
              typeof rawCopy.videoTitle === "string"
                ? rawCopy.videoTitle
                : localeDefaults?.videoTitle ?? defaultContent.videoTitle,
              typeof rawCopy.videoText === "string"
                ? rawCopy.videoText
                : localeDefaults?.videoText ?? defaultContent.videoText,
              typeof rawCopy.videoUrl === "string" ? rawCopy.videoUrl : ""
            )
          : localeDefaults?.videos ?? videos;
        const normalizedLocalizedVideos = normalizeShowcaseVideos(rawCopy.videos, localizedFallback);
        const localizedVideos = appendVersionFiveVideos(
          upgradeVersionFourVideoCredits(
            upgradeVersionThreeVideoCopy(
              appendVersionTwoVideos(
                normalizedLocalizedVideos,
                localeDefaults?.videos ?? defaultContent.videos,
                savedVideoShowcaseVersion < 2 &&
                  Array.isArray(rawCopy.videos) &&
                  rawCopy.videos.length > 0
              ),
              localeDefaults?.videos ?? defaultContent.videos,
              savedVideoShowcaseVersion < 3
            ),
            localeDefaults?.videos ?? defaultContent.videos,
            savedVideoShowcaseVersion < 4
          ),
          localeDefaults?.videos ?? defaultContent.videos,
          savedVideoShowcaseVersion < 5 && !customLegacyLocaleVideo
        );

        return [
          locale,
          {
            ...localeDefaults,
            ...rawCopy,
            eventPackages: Array.isArray(rawCopy.eventPackages)
              ? rawCopy.eventPackages
              : localeDefaults?.eventPackages ?? defaultContent.eventPackages,
            videos: localizedVideos
          }
        ];
      })
    )
  };
  const rawSpanishCopy = isRecord(rawLocales.es) ? rawLocales.es : {};
  const savedRootTitle = typeof raw.siteTitle === "string" ? raw.siteTitle.trim() : "";
  const spanishTitleStillUsesLegacyDefault =
    typeof rawSpanishCopy.siteTitle !== "string" ||
    rawSpanishCopy.siteTitle === defaultContent.locales?.es?.siteTitle;

  if (
    savedRootTitle &&
    savedRootTitle !== defaultContent.siteTitle &&
    spanishTitleStillUsesLegacyDefault
  ) {
    locales.es = {
      ...locales.es,
      siteTitle: savedRootTitle
    };
  }

  return {
    ...defaultContent,
    ...raw,
    analytics: {
      trackingEnabled:
        isRecord(raw.analytics) &&
        typeof raw.analytics.trackingEnabled === "boolean"
          ? raw.analytics.trackingEnabled
          : defaultContent.analytics.trackingEnabled,
    },
    videoShowcaseVersion: currentVideoShowcaseVersion,
    videos,
    credentials: Array.isArray(raw.credentials) ? raw.credentials : defaultContent.credentials,
    services: Array.isArray(raw.services) ? raw.services : defaultContent.services,
    lessonPackages: Array.isArray(raw.lessonPackages)
      ? raw.lessonPackages
      : defaultContent.lessonPackages,
    eventPackages: Array.isArray(raw.eventPackages)
      ? raw.eventPackages
      : defaultContent.eventPackages,
    gallery: Array.isArray(raw.gallery) ? raw.gallery : defaultContent.gallery,
    testimonials: Array.isArray(raw.testimonials)
      ? raw.testimonials
      : defaultContent.testimonials,
    theme: normalizeThemeForStorage({
      ...defaultContent.theme,
      ...rawTheme,
      surface: {
        ...defaultContent.theme.surface,
        ...(isRecord(rawTheme.surface) ? rawTheme.surface : {})
      },
      light: {
        ...defaultContent.theme.light,
        ...rawLight
      }
    }),
    themeHistory: normalizeThemeHistory(raw.themeHistory),
    seo: {
      ...defaultContent.seo,
      ...(isRecord(raw.seo) ? raw.seo : {})
    },
    socialLinks: normalizeSocialLinks(raw.socialLinks),
    locales
  };
}

async function getBlobDocument(): Promise<Record<string, unknown> | null> {
  if (!shouldUseBlobStorage()) {
    return null;
  }

  try {
    const blob = await head(blobKey);
    const response = await fetch(`${blob.url}?v=${Date.now()}`, { cache: "no-store" });

    if (!response.ok) {
      return null;
    }

    const value: unknown = await response.json();
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

async function getFileDocument(): Promise<Record<string, unknown>> {
  try {
    const raw = await fs.readFile(getContentPath(), "utf8");
    const value: unknown = JSON.parse(raw);
    return isRecord(value) ? value : {};
  } catch {
    return { ...defaultContent };
  }
}

export async function getSiteContentDocument(): Promise<Record<string, unknown>> {
  return (await getBlobDocument()) ?? (await getFileDocument());
}

export async function getSiteContent(): Promise<SiteContent> {
  return normalizeSiteContent(await getSiteContentDocument());
}

async function writeSiteContentDocument(content: Record<string, unknown>) {
  if (shouldUseBlobStorage()) {
    await put(blobKey, JSON.stringify(content, null, 2), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json"
    });
    return;
  }

  const contentPath = getContentPath();
  const temporaryPath = `${contentPath}.${process.pid}.${randomUUID()}.tmp`;
  await fs.mkdir(path.dirname(contentPath), { recursive: true });
  await fs.writeFile(temporaryPath, `${JSON.stringify(content, null, 2)}\n`, "utf8");
  try {
    await fs.rename(temporaryPath, contentPath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true });
    throw error;
  }
}

export async function saveSiteContent(content: SiteContent) {
  await writeSiteContentDocument(normalizeSiteContent(content));
}

export async function saveThemeToSiteContentDocument(
  content: Record<string, unknown>,
  theme: SiteTheme,
  themeHistory: ThemeRevision[]
) {
  await writeSiteContentDocument(
    mergeThemeIntoContentDocument(content, theme, themeHistory)
  );
}

export function mergeThemeIntoContent(
  content: SiteContent,
  theme: SiteTheme,
  themeHistory: ThemeRevision[]
): SiteContent {
  return normalizeSiteContent({
    ...content,
    theme,
    themeHistory
  });
}

export function mergeThemeIntoContentDocument(
  content: Record<string, unknown>,
  theme: SiteTheme,
  themeHistory: ThemeRevision[]
): Record<string, unknown> {
  return {
    ...content,
    theme: normalizeThemeForStorage(theme),
    themeHistory: normalizeThemeHistory(themeHistory)
  };
}
