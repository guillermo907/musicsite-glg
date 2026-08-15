"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import {
  getSiteContentDocument,
  normalizeSiteContent,
  saveSiteContent,
  saveThemeToSiteContentDocument
} from "@/lib/content";
import {
  buildThemeHistory,
  restoreStockTheme,
  restoreThemeFromHistory,
  themesMatch
} from "@/lib/theme-history";
import { normalizeThemeForStorage } from "@/lib/theme-contrast";
import type { SiteContent, SiteTheme, ThemeRevision } from "@/lib/types";

export type SaveState = {
  ok: boolean;
  message: string;
  content?: SiteContent;
  theme?: SiteTheme;
  themeHistory?: ThemeRevision[];
};

function revalidateSite() {
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/", "layout");
  revalidatePath("/admin");
}

export async function saveSiteContentAction(
  _previousState: SaveState,
  formData: FormData
): Promise<SaveState> {
  await requireAdmin();

  const raw = formData.get("content");

  if (typeof raw !== "string") {
    return { ok: false, message: "Missing content payload." };
  }

  try {
    const parsed = normalizeSiteContent(JSON.parse(raw) as SiteContent);
    const currentDocument = await getSiteContentDocument();
    const current = normalizeSiteContent(currentDocument);
    const nextContent = normalizeSiteContent({
      ...parsed,
      theme: current.theme,
      themeHistory: current.themeHistory
    });
    await saveSiteContent(nextContent);
    revalidateSite();
    return {
      ok: true,
      message: "Saved. The homepage and preview now use this exact content.",
      content: nextContent
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not save content."
    };
  }
}

export async function saveSiteThemeAction(
  _previousState: SaveState,
  formData: FormData
): Promise<SaveState> {
  await requireAdmin();
  const rawTheme = formData.get("theme");

  if (typeof rawTheme !== "string") {
    return { ok: false, message: "The latest theme draft was not included." };
  }

  try {
    const currentDocument = await getSiteContentDocument();
    const current = normalizeSiteContent(currentDocument);
    const nextTheme = normalizeThemeForStorage(JSON.parse(rawTheme));
    const unchanged = themesMatch(current.theme, nextTheme);
    const themeHistory = buildThemeHistory(
      current.themeHistory,
      current.theme,
      nextTheme
    );

    if (!unchanged) {
      await saveThemeToSiteContentDocument(currentDocument, nextTheme, themeHistory);
      revalidateSite();
    }

    return {
      ok: true,
      message: unchanged
        ? "Theme already saved. No duplicate revision was created."
        : "Theme saved. Public routes now use this exact draft.",
      theme: nextTheme,
      themeHistory
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not save the theme."
    };
  }
}

export async function restoreThemeRevisionAction(
  _previousState: SaveState,
  formData: FormData
): Promise<SaveState> {
  await requireAdmin();
  const revisionId = formData.get("revisionId");

  if (typeof revisionId !== "string" || !revisionId.trim()) {
    return { ok: false, message: "Choose a valid theme revision to restore." };
  }

  try {
    const currentDocument = await getSiteContentDocument();
    const current = normalizeSiteContent(currentDocument);
    const restored = restoreThemeFromHistory(
      current.theme,
      current.themeHistory,
      revisionId
    );

    if (!restored) {
      return { ok: false, message: "That theme revision is no longer available." };
    }

    await saveThemeToSiteContentDocument(
      currentDocument,
      restored.theme,
      restored.themeHistory
    );
    revalidateSite();

    return {
      ok: true,
      message: "Theme restored. The theme it replaced is now the newest backup.",
      theme: restored.theme,
      themeHistory: restored.themeHistory
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not restore the theme revision."
    };
  }
}

export async function restoreStockThemeAction(
  _previousState: SaveState,
  _formData: FormData
): Promise<SaveState> {
  void _previousState;
  void _formData;
  await requireAdmin();

  try {
    const currentDocument = await getSiteContentDocument();
    const current = normalizeSiteContent(currentDocument);
    const restored = restoreStockTheme(current.theme, current.themeHistory);

    if (!restored.unchanged) {
      await saveThemeToSiteContentDocument(
        currentDocument,
        restored.theme,
        restored.themeHistory
      );
      revalidateSite();
    }

    return {
      ok: true,
      message: restored.unchanged
        ? "Stock theme is already active. No duplicate revision was created."
        : "Stock theme restored. The theme it replaced is now the newest backup.",
      theme: restored.theme,
      themeHistory: restored.themeHistory
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not restore the stock theme."
    };
  }
}

export async function signOutAction() {
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/admin/login" });
}
