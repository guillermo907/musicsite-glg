import type { MetadataRoute } from "next";
import { PUBLIC_SITE_URL } from "@/lib/public-site-url";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${PUBLIC_SITE_URL}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${PUBLIC_SITE_URL}/events/`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${PUBLIC_SITE_URL}/lessons/`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];
}
