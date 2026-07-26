import { promises as fs } from "node:fs";
import path from "node:path";
import { head, put } from "@vercel/blob";
import { defaultContent } from "./default-content";
import { normalizeThemeHistory } from "./theme-history";
import { normalizeThemeForStorage } from "./theme-contrast";
import type { SiteContent, SiteTheme, ThemeRevision } from "./types";

const blobKey = "site-content.json";

function getContentPath() {
  const testPath =
    process.env.NODE_ENV !== "production" ? process.env.SITE_CONTENT_FILE?.trim() : "";
  return testPath ? path.resolve(testPath) : path.join(process.cwd(), "data", "site-content.json");
}

function shouldUseBlobStorage() {
  return process.env.NODE_ENV === "production" && Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function normalizeSiteContent(value: unknown): SiteContent {
  const raw = isRecord(value) ? (value as Partial<SiteContent>) : {};
  const rawTheme: Record<string, unknown> = isRecord(raw.theme) ? raw.theme : {};
  const rawLight: Record<string, unknown> = isRecord(rawTheme.light) ? rawTheme.light : {};

  return {
    ...defaultContent,
    ...raw,
    credentials: Array.isArray(raw.credentials) ? raw.credentials : defaultContent.credentials,
    services: Array.isArray(raw.services) ? raw.services : defaultContent.services,
    lessonPackages: Array.isArray(raw.lessonPackages)
      ? raw.lessonPackages
      : defaultContent.lessonPackages,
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
    socialLinks: {
      ...defaultContent.socialLinks,
      ...(isRecord(raw.socialLinks) ? raw.socialLinks : {})
    },
    locales: {
      ...defaultContent.locales,
      ...Object.fromEntries(
        Object.entries(isRecord(raw.locales) ? raw.locales : {}).map(([locale, copy]) => [
          locale,
          {
            ...defaultContent.locales?.[locale as keyof typeof defaultContent.locales],
            ...(isRecord(copy) ? copy : {})
          }
        ])
      )
    }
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
  await fs.mkdir(path.dirname(contentPath), { recursive: true });
  await fs.writeFile(contentPath, `${JSON.stringify(content, null, 2)}\n`, "utf8");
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
