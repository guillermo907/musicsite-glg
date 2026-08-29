#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const mapPath = resolve(root, "hostgator/route-map.json");
const failures = [];

if (!existsSync(mapPath)) {
  console.error("HostGator route contract failed: hostgator/route-map.json is missing.");
  process.exit(1);
}

let contract;
try {
  contract = JSON.parse(readFileSync(mapPath, "utf8"));
} catch (error) {
  console.error(`HostGator route contract failed: ${error.message}`);
  process.exit(1);
}

if (contract.version !== 2 || !Array.isArray(contract.routes)) {
  failures.push("route-map.json must use the canonical PHP route contract (version 2)");
}

const implementationPath = resolve(root, String(contract.implementation ?? ""));
if (!contract.implementation || !existsSync(implementationPath)) {
  failures.push(`PHP implementation does not exist (${String(contract.implementation)})`);
}
const application = existsSync(implementationPath)
  ? readFileSync(implementationPath, "utf8")
  : "";

const operations = new Set();
for (const route of contract.routes ?? []) {
  if (typeof route.path !== "string" || !route.path.startsWith("/api/")) {
    failures.push(`invalid API path (${String(route.path)})`);
    continue;
  }
  if (!application.includes(`'${route.path}'`)) {
    failures.push(`${route.path}: absent from ${contract.implementation}`);
  }
  if (!Array.isArray(route.methods) || route.methods.length === 0) {
    failures.push(`${route.path}: methods are empty`);
  }
  if (!Array.isArray(route.tests) || route.tests.length === 0) {
    failures.push(`${route.path}: tests are empty`);
  }
  for (const method of route.methods ?? []) {
    if (!/^(GET|POST|PUT|PATCH|DELETE)$/.test(method)) {
      failures.push(`${route.path}: invalid method ${String(method)}`);
      continue;
    }
    const operation = `${method} ${route.path}`;
    if (operations.has(operation)) failures.push(`${operation}: duplicate operation`);
    operations.add(operation);
  }
}

if (!Array.isArray(contract.testFiles) || contract.testFiles.length === 0) {
  failures.push("route-map.json: testFiles must list executable coverage files");
} else {
  for (const testPath of contract.testFiles) {
    if (typeof testPath !== "string" || !existsSync(resolve(root, testPath))) {
      failures.push(`route-map.json: test file does not exist (${String(testPath)})`);
    }
  }
}

if (/@vercel\/blob|BLOB_READ_WRITE_TOKEN|next-auth|vercel/i.test(application)) {
  failures.push(`${contract.implementation}: contains an obsolete provider dependency`);
}

if (failures.length > 0) {
  console.error("HostGator route contract failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`HostGator PHP route contract passed (${operations.size} operations).`);
