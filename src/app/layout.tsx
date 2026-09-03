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

const publicContentApiBase = (
  process.env.NEXT_PUBLIC_HOSTGATOR_API_BASE ??
  process.env.NEXT_PUBLIC_HOSTGATOR_API_BASE_URL ??
  "/api"
)
  .trim()
  .replace(/\/$/, "");

const publicContentUrl = `${publicContentApiBase}/public/content`;
const serializedPublicContentUrl = JSON.stringify(publicContentUrl).replace(
  /</g,
  "\\u003c",
);

const publicContentBootstrapScript = `(()=>{const path=location.pathname.replace(/\\/+$/,"")||"/";if(path!=="/"&&path!=="/events")return;const url=${serializedPublicContentUrl};const controller=new AbortController();const timeoutId=setTimeout(()=>controller.abort(),10000);const request=fetch(url,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal}).then((response)=>{if(!response.ok)throw new Error("Public content request failed ("+response.status+")");const contentType=response.headers.get("content-type")||"";if(!contentType.toLowerCase().includes("application/json"))throw new Error("Public content response was not JSON");return response.json();}).finally(()=>clearTimeout(timeoutId));request.catch(()=>{});window.__GL_PUBLIC_CONTENT_BOOTSTRAP__={request,startedAt:Date.now(),url};})();`;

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
      data-runtime-content-state="pending"
    >
      <head>
        {/* Start content I/O before React and reuse this exact promise at hydration. */}
        <script
          id="public-content-bootstrap"
          dangerouslySetInnerHTML={{ __html: publicContentBootstrapScript }}
        />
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
