"use client";

import { useAnalytics } from "@/hooks/useAnalytics";

export function AnalyticsProvider({
  children,
  enabled,
}: {
  children: React.ReactNode;
  enabled: boolean;
}) {
  useAnalytics({ page: "home", enabled });

  return <>{children}</>;
}
