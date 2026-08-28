import type { Metadata } from "next";
import Script from "next/script";
import { defaultContent } from "@/lib/default-content";
import { themeCssVariables } from "@/lib/theme-contrast";
import "./globals.scss";

export const metadata: Metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://guillermolopezguitar.com"),
    title: defaultContent.seo.title,
    description: defaultContent.seo.description,
    openGraph: {
      title: defaultContent.seo.title,
      description: defaultContent.seo.description,
      images: [defaultContent.seo.ogImage]
    }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      style={themeCssVariables(defaultContent.theme) as React.CSSProperties}
      suppressHydrationWarning
    >
      <body>
        <Script id="theme-restore" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem("auto-gdl-theme");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}}catch(e){}`}
        </Script>
        {children}
      </body>
    </html>
  );
}
