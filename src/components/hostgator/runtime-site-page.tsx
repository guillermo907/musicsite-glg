"use client";

import { useEffect, useState } from "react";
import { EventsPage } from "@/components/home/events-page";
import { HomePage } from "@/components/home/home-page";
import { LessonsPage } from "@/components/home/lessons-page";
import { refreshThemeFavicon } from "@/components/ui/dynamic-theme-favicon";
import { applyRuntimeThemeVariables } from "@/lib/apply-theme-variables";
import {
  loadBootstrappedPublicContent,
  loadPublicContent,
} from "@/lib/hostgator-api";
import {
  createPendingRuntimeContentState,
  resolveSavedRuntimeContentState,
  type RuntimeContentState,
} from "@/lib/runtime-content-state";
import {
  applyRuntimeDocumentMetadata,
  type RuntimePublicPage,
} from "@/lib/runtime-document-metadata";
import styles from "./runtime-site-page.module.scss";

type RuntimeSitePageProps = {
  page: RuntimePublicPage;
};

export function RuntimeSitePage({ page }: RuntimeSitePageProps) {
  const [runtimeContent, setRuntimeContent] = useState<RuntimeContentState>(
    createPendingRuntimeContentState,
  );
  const [loadIssue, setLoadIssue] = useState(false);

  useEffect(() => {
    let active = true;
    let attempt = 0;
    let requestController: AbortController | null = null;
    let requestTimeout = 0;
    let retryTimer = 0;

    const loadSavedContent = async (useBootstrap: boolean) => {
      requestController = new AbortController();
      if (!useBootstrap) {
        requestTimeout = window.setTimeout(
          () => requestController?.abort(),
          30_000,
        );
      }

      try {
        const nextContent = useBootstrap
          ? await loadBootstrappedPublicContent(requestController.signal)
          : await loadPublicContent(requestController.signal);
        if (!active) return;

        const resolved = resolveSavedRuntimeContentState(nextContent);
        applyRuntimeThemeVariables(nextContent.theme);
        applyRuntimeDocumentMetadata(nextContent, page);
        refreshThemeFavicon();
        // Commit readiness before React reveals the public page. This prevents
        // one unthemed frame where saved decorative artwork is still hidden.
        document.documentElement.dataset.runtimeContentState = resolved.status;
        document.documentElement.dataset.runtimeContentReady = "true";
        setRuntimeContent(resolved);
        setLoadIssue(false);
      } catch (error: unknown) {
        if (!active) return;
        console.warn("[Content] Saved site unavailable; retrying:", error);
        setLoadIssue(true);
        const retryDelay = Math.min(1_000 * 2 ** attempt, 8_000);
        attempt += 1;
        retryTimer = window.setTimeout(
          () => void loadSavedContent(false),
          retryDelay,
        );
      } finally {
        window.clearTimeout(requestTimeout);
      }
    };

    void loadSavedContent(true);

    return () => {
      active = false;
      window.clearTimeout(requestTimeout);
      window.clearTimeout(retryTimer);
      requestController?.abort();
      document.documentElement.dataset.runtimeContentState = "pending";
      delete document.documentElement.dataset.runtimeContentReady;
      delete document.documentElement.dataset.runtimeMetadataReady;
    };
  }, [page]);

  if (runtimeContent.status === "pending") {
    return (
      <main
        className={styles.loadingGate}
        data-runtime-content-state="pending"
        aria-busy="true"
        aria-live="polite"
      >
        <div className={styles.loadingMark} aria-hidden="true">
          GL
        </div>
        <p>{loadIssue ? "Reconnecting to the saved site…" : "Loading saved site…"}</p>
        {loadIssue ? (
          <button type="button" onClick={() => window.location.reload()}>
            Try now
          </button>
        ) : null}
      </main>
    );
  }

  const content = runtimeContent.content;

  return (
    <div data-runtime-content-state={runtimeContent.status}>
      {page === "events" ? (
        <EventsPage content={content} />
      ) : page === "lessons" ? (
        <LessonsPage content={content} />
      ) : (
        <HomePage content={content} />
      )}
    </div>
  );
}
