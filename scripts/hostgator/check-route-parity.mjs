#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";

const root = process.cwd();
const mapPath = resolve(root, "hostgator/route-map.json");

function walk(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).flatMap((name) => {
    const path = resolve(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const serverFeatures = new Set();
const expectedMappings = new Set();
for (const path of walk(resolve(root, "src"))) {
  const source = readFileSync(path, "utf8");
  const projectPath = relative(root, path).replaceAll("\\", "/");
  if (/src\/app\/api\/.+\/route\.(ts|tsx|js|jsx)$/.test(projectPath)) {
    serverFeatures.add(projectPath);
    const methods = new Set(
      [...source.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b/g)]
        .map((match) => match[1]),
    );
    for (const match of source.matchAll(/export\s+const\s*\{([^}]+)\}/g)) {
      for (const name of match[1].split(",").map((value) => value.trim())) {
        if (/^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)$/.test(name)) methods.add(name);
      }
    }
    for (const method of methods) expectedMappings.add(`${projectPath}#${method}`);
  }
  if (/src\/app\/.+actions\.(ts|tsx|js|jsx)$/.test(projectPath) || /^\s*["']use server["'];?/m.test(source)) {
    serverFeatures.add(projectPath);
    const actions = [...source.matchAll(/export\s+async\s+function\s+([A-Za-z_$][\w$]*)\b/g)]
      .map((match) => match[1]);
    for (const action of actions) expectedMappings.add(`${projectPath}#${action}`);
  }
}

if (!existsSync(mapPath)) {
  console.error("HostGator parity check failed: hostgator/route-map.json is missing.");
  process.exit(1);
}

let mappings;
let testFiles;
try {
  const parsed = JSON.parse(readFileSync(mapPath, "utf8"));
  mappings = Array.isArray(parsed) ? parsed : parsed.mappings;
  testFiles = Array.isArray(parsed) ? [] : parsed.testFiles;
} catch (error) {
  console.error(`HostGator parity check failed: ${error.message}`);
  process.exit(1);
}

if (!Array.isArray(mappings)) {
  console.error("HostGator parity check failed: route-map.json must contain a mappings array.");
  process.exit(1);
}

const sourceFile = (mapping) => typeof mapping.source === "string" ? mapping.source.split("#", 1)[0] : "";
const bySource = new Map();
for (const mapping of mappings) {
  const source = sourceFile(mapping);
  const existing = bySource.get(source) ?? [];
  existing.push(mapping);
  bySource.set(source, existing);
}
const failures = [];
const mappedOperations = new Set(mappings.map((mapping) => mapping.source));
for (const expected of [...expectedMappings].sort()) {
  if (!mappedOperations.has(expected)) failures.push(`${expected}: no operation-level PHP mapping`);
}
for (const source of [...serverFeatures].sort()) {
  const sourceMappings = bySource.get(source);
  if (!sourceMappings || sourceMappings.length === 0) {
    failures.push(`${source}: no PHP mapping`);
    continue;
  }
  for (const mapping of sourceMappings) {
    const label = mapping.source || source;
    if (mapping.status !== "implemented") failures.push(`${label}: status is not implemented`);
    if (!mapping.phpEndpoint) failures.push(`${label}: phpEndpoint is empty`);
    if (!Array.isArray(mapping.tests) || mapping.tests.length === 0) failures.push(`${label}: tests are empty`);
  }
}

for (const mapping of mappings) {
  if (!mapping.source || !serverFeatures.has(sourceFile(mapping))) {
    failures.push(`${mapping.source ?? "<missing source>"}: stale or invalid mapping`);
  }
}

if (!Array.isArray(testFiles) || testFiles.length === 0) {
  failures.push("route-map.json: testFiles must list the executable coverage files");
} else {
  for (const testPath of testFiles) {
    if (typeof testPath !== "string" || !existsSync(resolve(root, testPath))) {
      failures.push(`route-map.json: test file does not exist (${String(testPath)})`);
    }
  }
}

if (failures.length > 0) {
  console.error("HostGator parity check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`HostGator route parity passed (${serverFeatures.size} Node server feature files mapped).`);
