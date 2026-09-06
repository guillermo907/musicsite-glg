import { defaultContent } from "./default-content";
import { normalizeWhatsAppUrl } from "./contact";
import { normalizeThemeForStorage } from "./theme-contrast";
import { normalizeThemeHistory } from "./theme-history";
import { normalizeShowcaseVideos } from "./video";
import { normalizeEventsPage } from "./events-content";
import {
  CURRENT_LESSON_SHOWCASE_VERSION,
  normalizeLessonFields,
} from "./lesson-content";
import type { SiteContent, SiteCopy, SiteLocale } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function safeSocialUrl(value: unknown): string {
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
  const normalize = (entry: unknown, fallback: string) =>
    typeof entry === "string" ? safeSocialUrl(entry) : fallback;
  return {
    instagram: normalize(raw.instagram, defaultContent.socialLinks.instagram),
    facebook: normalize(raw.facebook, defaultContent.socialLinks.facebook),
    youtube: normalize(raw.youtube, defaultContent.socialLinks.youtube),
    spotify: normalize(raw.spotify, defaultContent.socialLinks.spotify),
    whatsapp: typeof raw.whatsapp === "string"
      ? normalizeWhatsAppUrl(raw.whatsapp)
      : defaultContent.socialLinks.whatsapp,
  };
}

function normalizeCopy(
  value: unknown,
  fallback: SiteCopy,
  restoreRetiredLessons: boolean,
): Partial<SiteCopy> {
  const source = isRecord(value) ? value : {};
  const raw = source as Partial<SiteCopy>;
  const lessons = normalizeLessonFields(source, fallback, restoreRetiredLessons);
  return {
    ...fallback,
    ...raw,
    credentials: Array.isArray(raw.credentials) ? raw.credentials : fallback.credentials,
    services: Array.isArray(raw.services) ? raw.services : fallback.services,
    ...lessons,
    eventPackages: Array.isArray(raw.eventPackages)
      ? raw.eventPackages
      : fallback.eventPackages,
    videos: normalizeShowcaseVideos(raw.videos, fallback.videos),
    gallery: Array.isArray(raw.gallery) ? raw.gallery : fallback.gallery,
    testimonials: Array.isArray(raw.testimonials)
      ? raw.testimonials
      : fallback.testimonials,
  };
}

/** Browser-safe normalization for runtime content returned by the PHP API. */
export function normalizeSiteContent(value: unknown): SiteContent {
  const raw = isRecord(value) ? (value as Partial<SiteContent>) : {};
  const rawTheme: Record<string, unknown> = isRecord(raw.theme) ? raw.theme : {};
  const rawLight: Record<string, unknown> = isRecord(rawTheme.light) ? rawTheme.light : {};
  const savedLessonShowcaseVersion =
    typeof raw.lessonShowcaseVersion === "number" &&
    Number.isFinite(raw.lessonShowcaseVersion)
      ? raw.lessonShowcaseVersion
      : 0;
  const restoreRetiredLessons =
    savedLessonShowcaseVersion < CURRENT_LESSON_SHOWCASE_VERSION;
  const baseCopy = normalizeCopy(raw, defaultContent, restoreRetiredLessons) as SiteCopy;
  const rawLocales = isRecord(raw.locales) ? raw.locales : {};
  const locales: SiteContent["locales"] = { ...defaultContent.locales };

  for (const locale of Object.keys(rawLocales) as SiteLocale[]) {
    if (locale !== "es") continue;
    const fallback = {
      ...defaultContent,
      ...(defaultContent.locales?.[locale] ?? {}),
      videos:
        defaultContent.locales?.[locale]?.videos ?? defaultContent.videos,
    } as SiteCopy;
    locales[locale] = normalizeCopy(
      rawLocales[locale],
      fallback,
      restoreRetiredLessons,
    );
  }

  return {
    ...defaultContent,
    ...baseCopy,
    lessonShowcaseVersion: CURRENT_LESSON_SHOWCASE_VERSION,
    videoShowcaseVersion:
      typeof raw.videoShowcaseVersion === "number"
        ? raw.videoShowcaseVersion
        : defaultContent.videoShowcaseVersion,
    analytics: {
      trackingEnabled:
        isRecord(raw.analytics) && typeof raw.analytics.trackingEnabled === "boolean"
          ? raw.analytics.trackingEnabled
          : defaultContent.analytics.trackingEnabled,
    },
    eventsPage: normalizeEventsPage(raw.eventsPage),
    theme: normalizeThemeForStorage({
      ...defaultContent.theme,
      ...rawTheme,
      surface: {
        ...defaultContent.theme.surface,
        ...(isRecord(rawTheme.surface) ? rawTheme.surface : {}),
      },
      decorativeShapes: {
        ...defaultContent.theme.decorativeShapes,
        ...(isRecord(rawTheme.decorativeShapes) ? rawTheme.decorativeShapes : {}),
      },
      favicon: {
        ...defaultContent.theme.favicon,
        ...(isRecord(rawTheme.favicon) ? rawTheme.favicon : {}),
      },
      light: {
        ...defaultContent.theme.light,
        ...rawLight,
      },
    }),
    themeHistory: normalizeThemeHistory(raw.themeHistory),
    seo: {
      ...defaultContent.seo,
      ...(isRecord(raw.seo) ? raw.seo : {}),
    },
    socialLinks: normalizeSocialLinks(raw.socialLinks),
    locales,
  };
}
