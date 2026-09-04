import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

import { buildThemeFavicon } from "../src/lib/theme-favicon";
import { normalizeSiteTheme } from "../src/lib/theme-contrast";
import type { SiteContent } from "../src/lib/types";

async function main() {
  const root = process.cwd();
  const content = JSON.parse(
    await readFile(resolve(root, "data/site-content.json"), "utf8"),
  ) as SiteContent;
  const theme = normalizeSiteTheme(content.theme);
  const result = buildThemeFavicon({
    settings: theme.favicon,
    effectiveTheme: theme,
  });
  const svg = `<!-- Generated from the saved theme by scripts/generate-favicon-assets.ts. -->\n${result.svg}\n`;

  await writeFile(resolve(root, "src/app/icon.svg"), svg, "utf8");
  await sharp(Buffer.from(result.svg))
    .resize(180, 180, { fit: "contain" })
    .png()
    .toFile(resolve(root, "src/app/apple-icon.png"));

  console.log("Generated src/app/icon.svg and src/app/apple-icon.png from the saved theme.");
}

void main();
