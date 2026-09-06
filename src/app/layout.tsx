import type { Metadata } from "next";
import { DynamicThemeFavicon } from "@/components/ui/dynamic-theme-favicon";
import { defaultContent } from "@/lib/default-content";
import { PUBLIC_SITE_URL } from "@/lib/public-site-url";
import "./globals.scss";

export const metadata: Metadata = {
    metadataBase: new URL(PUBLIC_SITE_URL),
    title: defaultContent.seo.title,
    description: defaultContent.seo.description,
    alternates: {
      canonical: "/"
    },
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

const publicContentBootstrapScript = `(()=>{const path=location.pathname.replace(/\\/+$/,"")||"/";if(path!=="/"&&path!=="/events"&&path!=="/lessons")return;const titleGuard=new MutationObserver(()=>{if(document.documentElement.dataset.runtimeMetadataReady!=="true"&&document.title)document.title="";});titleGuard.observe(document.head,{childList:true,subtree:true,characterData:true});document.title="";const url=${serializedPublicContentUrl};const controller=new AbortController();const timeoutId=setTimeout(()=>controller.abort(),30000);const request=fetch(url,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal}).then((response)=>{if(!response.ok)throw new Error("Public content request failed ("+response.status+")");const contentType=response.headers.get("content-type")||"";if(!contentType.toLowerCase().includes("application/json"))throw new Error("Public content response was not JSON");return response.json();}).then((payload)=>{const content=payload&&typeof payload==="object"&&payload.content&&typeof payload.content==="object"?payload.content:payload;const siteTitle=content&&typeof content.siteTitle==="string"?content.siteTitle.trim():"";const seoTitle=content&&content.seo&&typeof content.seo.title==="string"?content.seo.title.trim():"";const title=path==="/events"?(siteTitle?"Events | "+siteTitle:""):path==="/lessons"?(siteTitle?"Guitar Lessons | "+siteTitle:""):(seoTitle||siteTitle);titleGuard.disconnect();if(title)document.title=title;return payload;}).finally(()=>clearTimeout(timeoutId));request.catch(()=>{});window.__GL_PUBLIC_CONTENT_BOOTSTRAP__={request,startedAt:Date.now(),url};})();`;

const faviconFirstPaintScript = `(()=>{const selector='link[rel~="icon"]';document.querySelectorAll(selector).forEach((link)=>{link.media="not all";link.dataset.themeFaviconFallback="disabled";});const link=document.createElement("link");link.rel="icon";link.type="image/svg+xml";link.sizes="any";link.media="all";link.dataset.themeFavicon="true";link.href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3C/svg%3E";document.head.append(link);})();`;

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
        {/* Hide the build-time icon until the saved runtime theme is authoritative. */}
        <script
          id="favicon-first-paint-bootstrap"
          dangerouslySetInnerHTML={{ __html: faviconFirstPaintScript }}
        />
      </head>
      <body>
        <DynamicThemeFavicon />
        {children}
      </body>
    </html>
  );
}
