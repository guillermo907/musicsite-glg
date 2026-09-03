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

test("PHP route contract fails closed and accepts an implemented, tested route", () => {
  const root = fixture();
  try {
    mkdirSync(join(root, "hostgator/api/src"), { recursive: true });
    mkdirSync(join(root, "hostgator/tests"), { recursive: true });
    writeFileSync(
      join(root, "hostgator/api/src/Application.php"),
      "<?php if ($method === 'GET' && $path === '/api/example') {}\n",
    );
    writeFileSync(join(root, "hostgator/tests/example.php"), "<?php\n");

    const missing = spawnSync(process.execPath, [parityScript], { cwd: root, encoding: "utf8" });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /route-map\.json is missing/);

    writeFileSync(
      join(root, "hostgator/route-map.json"),
      JSON.stringify({
        version: 2,
        implementation: "hostgator/api/src/Application.php",
        testFiles: ["hostgator/tests/example.php"],
        routes: [{
          methods: ["GET"],
          path: "/api/example",
          tests: ["hostgator/tests/example.php"],
        }],
      }),
    );
    const mapped = spawnSync(process.execPath, [parityScript], { cwd: root, encoding: "utf8" });
    assert.equal(mapped.status, 0, mapped.stderr);
    assert.match(mapped.stdout, /1 operations/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("artifact validation rejects Node runtime files and likely secrets", () => {
  const root = fixture();
  try {
    mkdirSync(join(root, "public_html/events"), { recursive: true });
    const pendingHtml =
      '<!doctype html><body><main data-runtime-content-state="pending" aria-busy="true"></main>' +
      '<script>self.__metadata="Guillermo Lopez Guitar"</script></body>';
    writeFileSync(join(root, "public_html/index.html"), pendingHtml);
    writeFileSync(join(root, "public_html/events/index.html"), pendingHtml);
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

test("artifact validation rejects public HTML that bypasses the runtime content gate", () => {
  const root = fixture();
  try {
    mkdirSync(join(root, "public_html/events"), { recursive: true });
    writeFileSync(
      join(root, "public_html/index.html"),
      '<!doctype html><main data-public-site="true">Guillermo Lopez Guitar</main>',
    );
    writeFileSync(
      join(root, "public_html/events/index.html"),
      '<!doctype html><main data-runtime-content-state="pending"></main>',
    );

    const result = spawnSync(process.execPath, [artifactScript, root], {
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /missing the runtime-content pending gate/);
    assert.match(result.stderr, /public site content was rendered before the runtime API resolved/);
    assert.match(result.stderr, /bundled stock content was serialized/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
