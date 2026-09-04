import type { MetadataRoute } from "next";
import { PUBLIC_SITE_URL } from "@/lib/public-site-url";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/"],
    },
    sitemap: `${PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
