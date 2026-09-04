"use client";

import { useEffect, useState } from "react";
import { EventsPage } from "@/components/home/events-page";
import { HomePage } from "@/components/home/home-page";
import { applyRuntimeThemeVariables } from "@/lib/apply-theme-variables";
import { defaultContent } from "@/lib/default-content";
import { loadBootstrappedPublicContent } from "@/lib/hostgator-api";
import {
  createPendingRuntimeContentState,
  resolveFallbackRuntimeContentState,
  resolveSavedRuntimeContentState,
  type RuntimeContentState,
} from "@/lib/runtime-content-state";
import styles from "./runtime-site-page.module.scss";

type RuntimeSitePageProps = {
  page: "home" | "events";
};

export function RuntimeSitePage({ page }: RuntimeSitePageProps) {
  const [runtimeContent, setRuntimeContent] = useState<RuntimeContentState>(
    createPendingRuntimeContentState,
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const fallbackTimer = window.setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      applyRuntimeThemeVariables(defaultContent.theme);
      setRuntimeContent(resolveFallbackRuntimeContentState(defaultContent));
    }, 12_000);

    loadBootstrappedPublicContent(controller.signal)
      .then((nextContent) => {
        if (active) {
          applyRuntimeThemeVariables(nextContent.theme);
          setRuntimeContent(resolveSavedRuntimeContentState(nextContent));
        }
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        console.error("[Content] Runtime content refresh failed:", error);
        if (active) {
          applyRuntimeThemeVariables(defaultContent.theme);
          setRuntimeContent(resolveFallbackRuntimeContentState(defaultContent));
        }
      })
      .finally(() => {
        window.clearTimeout(fallbackTimer);
      });

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.runtimeContentState = runtimeContent.status;

    if (runtimeContent.status === "pending") {
      delete document.documentElement.dataset.runtimeContentReady;
      return;
    }

    document.documentElement.dataset.runtimeContentReady = "true";
    return () => {
      delete document.documentElement.dataset.runtimeContentReady;
    };
  }, [runtimeContent.status]);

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
        <p>Loading site&hellip;</p>
      </main>
    );
  }

  const content = runtimeContent.content;

  return (
    <div data-runtime-content-state={runtimeContent.status}>
      {page === "events" ? (
        <EventsPage content={content} />
      ) : (
        <HomePage content={content} />
      )}
    </div>
  );
}
