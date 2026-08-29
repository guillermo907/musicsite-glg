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

if (failures.length > 0) {
  console.error("HostGator artifact validation failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`HostGator artifact validation passed (${walk(artifactRoot).length} files scanned).`);
