import type { Metadata } from "next";
import { defaultContent } from "@/lib/default-content";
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
      suppressHydrationWarning
    >
      <head>
        {/* The saved runtime theme must block first paint; Next cannot bundle this PHP endpoint. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/api/public/theme.css" />
        <script
          id="theme-mode-bootstrap"
          dangerouslySetInnerHTML={{
            __html:
              'try{var t=localStorage.getItem("guillermo-lopez-theme")||localStorage.getItem("auto-gdl-theme");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}}catch(e){}',
          }}
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
