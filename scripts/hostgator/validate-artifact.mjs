#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";

const artifactRoot = resolve(process.argv[2] || "dist/hostgator/stage");
if (!existsSync(artifactRoot)) {
  console.error(`Artifact directory does not exist: ${artifactRoot}`);
  process.exit(1);
}

function walk(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const forbiddenParts = new Set([".git", ".next", "node_modules"]);
const forbiddenFiles = /(^|\/)(server\.js|package(?:-lock)?\.json|config\.local\.php|\.env(?:\..+)?|id_(?:rsa|ed25519)|.*\.(?:pem|key|p12|pfx|sql\.(?:gz|zip)))$/i;
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:BLOB_READ_WRITE_TOKEN|GOOGLE_CLIENT_SECRET|AUTH_SECRET|MYSQL_PWD)\s*[=:]\s*["']?[A-Za-z0-9_./+@:-]{8,}/,
  /(?:DB_PASSWORD|DATABASE_PASSWORD)\s*[=:]\s*["']?(?!replace|example|local)[^\s"']{8,}/i,
  /(?:ghp|github_pat)_[A-Za-z0-9_]{20,}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /(?:sk_live|sk_test)_[0-9A-Za-z]{16,}/,
];
const textExtensions = new Set([".css", ".html", ".htaccess", ".js", ".json", ".md", ".php", ".sql", ".txt", ".xml"]);
const failures = [];

function validatePublicContentGate() {
  const publicRoot = resolve(artifactRoot, "public_html");
  if (!existsSync(publicRoot)) return;

  const stockCopy = [
    "Guillermo Lopez Guitar",
    "Jazz for weddings, parties, and recordings with musical judgment.",
    "Three rooms. One musical instinct.",
    "A clear starting point for every kind of room.",
  ];

  for (const routeFile of ["index.html", "events/index.html", "lessons/index.html"]) {
    const file = resolve(publicRoot, routeFile);
    if (!existsSync(file)) {
      failures.push(`public_html/${routeFile}: required public route is missing`);
      continue;
    }

    const html = readFileSync(file, "utf8");
    if (!/data-runtime-content-state=["']pending["']/i.test(html)) {
      failures.push(
        `public_html/${routeFile}: missing the runtime-content pending gate`,
      );
    }
    // Static metadata and Next's hydration payload can legitimately mention the
    // bundled defaults. Only markup/text that the browser can visibly emit before
    // hydration is forbidden here.
    const body = html.match(/<body(?:\s[^>]*)?>([\s\S]*?)<\/body>/i)?.[1] ?? html;
    const visibleBody = body.replace(
      /<(?:script|style|template|noscript)(?:\s[^>]*)?>[\s\S]*?<\/(?:script|style|template|noscript)>/gi,
      "",
    );
    if (/data-public-site(?:\s|=|>)/i.test(visibleBody)) {
      failures.push(
        `public_html/${routeFile}: public site content was rendered before the runtime API resolved`,
      );
    }
    for (const copy of stockCopy) {
      if (visibleBody.includes(copy)) {
        failures.push(
          `public_html/${routeFile}: bundled stock content was serialized (${JSON.stringify(copy)})`,
        );
      }
    }
  }
}

function validateBrandIcons() {
  const publicRoot = resolve(artifactRoot, "public_html");
  const iconPath = resolve(publicRoot, "icon.svg");
  const appleIconPath = resolve(publicRoot, "apple-icon.png");
  const indexPath = resolve(publicRoot, "index.html");

  if (!existsSync(iconPath)) {
    failures.push("public_html/icon.svg: required brand icon is missing");
  } else {
    const svg = readFileSync(iconPath, "utf8");
    const hasModernMonogram = /data-monogram-letter=["']G["']/.test(svg) &&
      /data-monogram-letter=["']L["']/.test(svg) &&
      !/<text|font-family|serif/i.test(svg);
    const hasCircularSafeArea = /<clipPath[^>]*>[\s\S]*?<circle\b/.test(svg);
    if ((svg.match(/data-guitar-string=/g) ?? []).length !== 6 || !hasModernMonogram || !hasCircularSafeArea) {
      failures.push("public_html/icon.svg: expected the circular modern GL mark over exactly six vertical guitar strings");
    }
  }
  if (!existsSync(appleIconPath) || statSync(appleIconPath).size === 0) {
    failures.push("public_html/apple-icon.png: required Apple touch icon is missing or empty");
  }
  if (existsSync(indexPath)) {
    const html = readFileSync(indexPath, "utf8");
    if (!/rel=["']icon["'][^>]+href=["']\/icon\.svg\?/i.test(html)) {
      failures.push("public_html/index.html: generated SVG icon metadata is missing");
    }
    if (!/rel=["']apple-touch-icon["'][^>]+href=["']\/apple-icon\.png\?/i.test(html)) {
      failures.push("public_html/index.html: generated Apple icon metadata is missing");
    }
  }
}

for (const file of walk(artifactRoot)) {
  const path = relative(artifactRoot, file).replaceAll("\\", "/");
  const parts = path.split("/");
  const hasFrontendSource = path === "src" || path.startsWith("src/") ||
    path.startsWith("public_html/src/") || path.startsWith("private/src/");
  const packagedBackup = parts.includes("backups") && !path.endsWith("/.gitignore");
  if (parts.some((part) => forbiddenParts.has(part)) || packagedBackup || hasFrontendSource || forbiddenFiles.test(path)) {
    failures.push(`${path}: forbidden production file`);
    continue;
  }
  const dot = file.lastIndexOf(".");
  const extension = dot >= 0 ? file.slice(dot).toLowerCase() : "";
  if (!textExtensions.has(extension) && !path.endsWith(".htaccess")) continue;
  const content = readFileSync(file, "utf8");
  for (const pattern of secretPatterns) {
    if (pattern.test(content)) failures.push(`${path}: possible secret (${pattern.source})`);
  }
}

validatePublicContentGate();
validateBrandIcons();

if (failures.length > 0) {
  console.error("HostGator artifact validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`HostGator artifact validation passed (${walk(artifactRoot).length} files scanned).`);
