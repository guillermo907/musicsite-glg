"use client";

import { useEffect, useState } from "react";
import { EventsPage } from "@/components/home/events-page";
import { HomePage } from "@/components/home/home-page";
import { loadPublicContent } from "@/lib/hostgator-api";
import type { SiteContent } from "@/lib/types";

type RuntimeSitePageProps = {
  initialContent: SiteContent;
  page: "home" | "events";
};

export function RuntimeSitePage({ initialContent, page }: RuntimeSitePageProps) {
  // A static fallback must never emit analytics before the server-side toggle
  // has been read. Tracking starts only after the public endpoint opts in.
  const [content, setContent] = useState<SiteContent>(() => ({
    ...initialContent,
    analytics: { trackingEnabled: false },
  }));
  const [runtimeContentReady, setRuntimeContentReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    loadPublicContent(controller.signal)
      .then((nextContent) => {
        setContent(nextContent);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // The bundled content remains a fully usable offline/error fallback.
        console.error("[Content] Runtime content refresh failed:", error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setRuntimeContentReady(true);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!runtimeContentReady) return;
    document.documentElement.dataset.runtimeContentReady = "true";
    return () => {
      delete document.documentElement.dataset.runtimeContentReady;
    };
  }, [runtimeContentReady]);

  return page === "events" ? (
    <EventsPage content={content} />
  ) : (
    <HomePage content={content} />
  );
}
