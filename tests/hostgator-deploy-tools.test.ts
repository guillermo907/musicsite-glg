import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const parityScript = resolve("scripts/hostgator/check-route-parity.mjs");
const artifactScript = resolve("scripts/hostgator/validate-artifact.mjs");

function fixture(): string {
  return mkdtempSync(join(tmpdir(), "glg-hostgator-tools-"));
}

test("route parity fails closed and accepts an implemented, tested mapping", () => {
  const root = fixture();
  try {
    mkdirSync(join(root, "src/app/api/example"), { recursive: true });
    mkdirSync(join(root, "hostgator"), { recursive: true });
    mkdirSync(join(root, "hostgator/tests"), { recursive: true });
    writeFileSync(join(root, "src/app/api/example/route.ts"), "export async function GET() {}\n");
    writeFileSync(join(root, "hostgator/tests/example.php"), "<?php\n");

    const missing = spawnSync(process.execPath, [parityScript], { cwd: root, encoding: "utf8" });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /route-map\.json is missing/);

    writeFileSync(
      join(root, "hostgator/route-map.json"),
      JSON.stringify({
        testFiles: ["hostgator/tests/example.php"],
        mappings: [{
          source: "src/app/api/example/route.ts#GET",
          phpEndpoint: "/api/example",
          status: "implemented",
          tests: ["hostgator/tests/example.php"],
        }],
      }),
    );
    const mapped = spawnSync(process.execPath, [parityScript], { cwd: root, encoding: "utf8" });
    assert.equal(mapped.status, 0, mapped.stderr);
    assert.match(mapped.stdout, /1 Node server feature files mapped/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("artifact validation rejects Node runtime files and likely secrets", () => {
  const root = fixture();
  try {
    mkdirSync(join(root, "public_html"), { recursive: true });
    writeFileSync(join(root, "public_html/index.html"), "<!doctype html><title>Safe</title>");
    const safe = spawnSync(process.execPath, [artifactScript, root], { encoding: "utf8" });
    assert.equal(safe.status, 0, safe.stderr);

    writeFileSync(join(root, "public_html/server.js"), "console.log('node server')");
    writeFileSync(join(root, "public_html/leak.txt"), "AUTH_SECRET=definitely-not-public");
    const unsafe = spawnSync(process.execPath, [artifactScript, root], { encoding: "utf8" });
    assert.notEqual(unsafe.status, 0);
    assert.match(unsafe.stderr, /server\.js: forbidden production file/);
    assert.match(unsafe.stderr, /possible secret/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
