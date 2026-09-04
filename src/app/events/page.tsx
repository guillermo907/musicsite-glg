import type { Metadata } from "next";
import { RuntimeSitePage } from "@/components/hostgator/runtime-site-page";
import { defaultContent } from "@/lib/default-content";

export const metadata: Metadata = (() => {
  const title = `Events | ${defaultContent.siteTitle}`;
  const description =
    "Live guitar for hotels, restaurants, private dinners, weddings, beach ceremonies, casino nights, gallery openings, corporate events, and stage performances.";

  return {
    title,
    description,
    alternates: {
      canonical: "/events/"
    },
    openGraph: {
      title,
      description,
      images: ["/events/main1-gallery.jpg"]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/events/main1-gallery.jpg"]
    }
  };
})();

export default function EventsRoute() {
  return <RuntimeSitePage page="events" />;
}
