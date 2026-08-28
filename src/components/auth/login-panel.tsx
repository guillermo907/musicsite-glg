"use client";

import { useEffect, useState } from "react";
import { beginAdminLogin, loadAdminSession } from "@/lib/hostgator-api";
import styles from "./login-panel.module.scss";

type LoginPanelProps = {
  callbackUrl: string;
};

export function LoginPanel({ callbackUrl }: LoginPanelProps) {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    loadAdminSession(controller.signal)
      .then((session) => {
        if (session.authenticated) window.location.replace(callbackUrl);
      })
      .catch(() => {
        // The sign-in action remains available if session lookup is unavailable.
      })
      .finally(() => setChecking(false));
    return () => controller.abort();
  }, [callbackUrl]);

  return (
    <main className={styles.shell}>
      <section className={styles.card}>
        <p className={styles.kicker}>Admin access</p>
        <h1>Studio control room</h1>
        <p>
          Sign in through the protected Google workspace assigned to Guillermo&apos;s
          administration team.
        </p>

        <button
          className={styles.google}
          type="button"
          disabled={checking}
          onClick={() => beginAdminLogin(callbackUrl)}
        >
          {checking ? "Checking session…" : "Continue with Google"}
        </button>
      </section>
    </main>
  );
}
