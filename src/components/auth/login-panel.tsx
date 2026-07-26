"use client";

import { signIn } from "next-auth/react";
import styles from "./login-panel.module.scss";

type LoginPanelProps = {
  callbackUrl: string;
};

export function LoginPanel({ callbackUrl }: LoginPanelProps) {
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
          onClick={() => signIn("google", { callbackUrl })}
        >
          Continue with Google
        </button>
      </section>
    </main>
  );
}
