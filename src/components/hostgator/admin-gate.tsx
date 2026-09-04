"use client";

import { useEffect, useState } from "react";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { applyRuntimeThemeVariables } from "@/lib/apply-theme-variables";
import { loadAdminSession, loadPublicContent } from "@/lib/hostgator-api";
import type { SiteContent } from "@/lib/types";
import styles from "./admin-gate.module.scss";

export function HostgatorAdminGate({ fallbackContent }: { fallbackContent: SiteContent }) {
  const [state, setState] = useState<
    | { status: "checking" }
    | { status: "error"; message: string }
    | { status: "ready"; content: SiteContent; email: string }
  >({ status: "checking" });

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      loadAdminSession(controller.signal),
      loadPublicContent(controller.signal),
    ])
      .then(([session, content]) => {
        if (!session.authenticated) {
          window.location.replace("/admin/login/");
          return;
        }
        applyRuntimeThemeVariables(content.theme);
        setState({
          status: "ready",
          content,
          email: session.email ?? "admin",
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "The admin workspace could not be loaded.",
        });
      });

    const sessionExpired = () => window.location.replace("/admin/login/");
    window.addEventListener("gl-admin-session-expired", sessionExpired);
    return () => {
      controller.abort();
      window.removeEventListener("gl-admin-session-expired", sessionExpired);
    };
  }, []);

  if (state.status === "checking") {
    return (
      <main className={styles.state} role="status">
        <span aria-hidden="true" />
        <strong>Opening the studio…</strong>
        <p>Verifying the protected admin session.</p>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className={styles.state} role="alert">
        <strong>Admin workspace unavailable</strong>
        <p>{state.message}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </main>
    );
  }

  return (
    <AdminDashboard
      initialContent={state.content ?? fallbackContent}
      userEmail={state.email}
    />
  );
}
