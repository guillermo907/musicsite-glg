import type { Metadata } from "next";
import { RuntimeSitePage } from "@/components/hostgator/runtime-site-page";
import { defaultContent } from "@/lib/default-content";

export const metadata: Metadata = (() => {
  const title = `Guitar Lessons | ${defaultContent.siteTitle}`;
  const description =
    "Private guitar lessons in technique, harmony, improvisation, repertoire, rhythm, and musical identity, available online and in person by request.";

  return {
    title,
    description,
    alternates: { canonical: "/lessons/" },
    openGraph: {
      title,
      description,
      images: ["/events/guillermo-studio-preparation.jpg"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/events/guillermo-studio-preparation.jpg"],
    },
  };
})();

export default function LessonsRoute() {
  return <RuntimeSitePage page="lessons" />;
}
