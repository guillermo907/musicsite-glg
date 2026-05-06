import { promises as fs } from "node:fs";
import path from "node:path";
import { defaultContent } from "./default-content";
import type { SiteContent } from "./types";

const contentPath = path.join(process.cwd(), "data", "site-content.json");
function mergeContent(raw: Partial<SiteContent>): SiteContent {
  return {
    ...defaultContent,
    ...raw,
    theme: {
      ...defaultContent.theme,
      ...raw.theme,
      light: {
        ...defaultContent.theme.light,
        ...raw.theme?.light
      }
    },
    seo: {
      ...defaultContent.seo,
      ...raw.seo
    },
    socialLinks: {
      ...defaultContent.socialLinks,
      ...raw.socialLinks
    },
    locales: {
      ...defaultContent.locales,
      ...Object.fromEntries(
        Object.entries(raw.locales ?? {}).map(([locale, copy]) => [
          locale,
          {
            ...defaultContent.locales?.[locale as keyof typeof defaultContent.locales],
            ...copy
          }
        ])
      )
    }
  };
}

export async function getSiteContent(): Promise<SiteContent> {
  try {
    const raw = await fs.readFile(contentPath, "utf8");
    return mergeContent(JSON.parse(raw) as Partial<SiteContent>);
  } catch {
    return defaultContent;
  }
}

export async function saveSiteContent(content: SiteContent) {
  await fs.mkdir(path.dirname(contentPath), { recursive: true });
  await fs.writeFile(contentPath, `${JSON.stringify(content, null, 2)}\n`, "utf8");
}
