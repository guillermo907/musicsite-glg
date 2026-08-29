#!/usr/bin/env node

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDirectory = path.resolve(process.argv[2] || "dist/hostgator/manual");
const migrationDirectory = path.join(root, "hostgator/api/migrations");
const contentPath = path.join(root, "data/site-content.json");

const migrationNames = (await readdir(migrationDirectory))
  .filter((name) => /^\d+_[A-Za-z0-9._-]+\.sql$/.test(name))
  .sort((left, right) => left.localeCompare(right));
if (migrationNames.length === 0) throw new Error("No versioned HostGator SQL migrations were found.");

const rawContent = await readFile(contentPath, "utf8");
const content = JSON.parse(rawContent);
if (!content || typeof content !== "object" || !content.theme) {
  throw new Error("data/site-content.json must contain the stock theme.");
}

const migrations = await Promise.all(migrationNames.map(async (name) => {
  const sql = await readFile(path.join(migrationDirectory, name), "utf8");
  if (!sql.trim()) throw new Error(`Migration ${name} is empty.`);
  return { name, sql: sql.trim(), checksum: createHash("sha256").update(sql).digest("hex") };
}));
const hex = (value) => Buffer.from(value, "utf8").toString("hex");
const compactContent = JSON.stringify(content);
const compactTheme = JSON.stringify(content.theme);

const migrationSql = migrations.map(({ name, sql, checksum }) => `-- Migration: ${name}
-- Import this section only when ${name} is absent from schema_migrations.
${sql}
INSERT IGNORE INTO schema_migrations (version, checksum)
VALUES ('${name}', '${checksum}');`).join("\n\n");

const installSql = `-- Guillermo Lopez Guitar: FIRST INSTALL ONLY
-- Existing installations must use hostgator-update.sql and import only unapplied migrations.
SET NAMES utf8mb4;

${migrationSql}

START TRANSACTION;
INSERT IGNORE INTO site_documents (name, document_json, version)
VALUES ('site-content', CONVERT(0x${hex(compactContent)} USING utf8mb4), 1);
INSERT IGNORE INTO settings (setting_key, setting_json)
VALUES ('stock_theme', CONVERT(0x${hex(compactTheme)} USING utf8mb4));
INSERT IGNORE INTO admins (email, display_name, active)
VALUES ('comando9073@gmail.com', 'Guillermo Lopez', 1);
COMMIT;
`;

const updateSql = `-- Guillermo Lopez Guitar: EXISTING INSTALLATIONS
-- Back up the database first. In phpMyAdmin, inspect schema_migrations and run only
-- sections whose version is absent. Migrations are additive and never seed or replace
-- content, appearance, media inventory, administrators, or analytics.
SET NAMES utf8mb4;

${migrationSql}
`;

await mkdir(path.join(outputDirectory, "migrations"), { recursive: true });
await Promise.all([
  writeFile(path.join(outputDirectory, "hostgator-install.sql"), installSql, { mode: 0o644 }),
  writeFile(path.join(outputDirectory, "hostgator-update.sql"), updateSql, { mode: 0o644 }),
  ...migrations.map(({ name, sql }) => writeFile(
    path.join(outputDirectory, "migrations", name),
    `${sql}\n`,
    { mode: 0o644 },
  )),
]);

console.log(`Generated first-install and additive-update SQL in ${outputDirectory}`);
