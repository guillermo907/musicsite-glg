import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const parityScript = resolve("scripts/hostgator/check-route-parity.mjs");
const artifactScript = resolve("scripts/hostgator/validate-artifact.mjs");

test("HostGator revalidates HTML while retaining long-lived asset caching", () => {
  const rules = readFileSync("deploy/hostgator/public-html.htaccess", "utf8");
  const buildScript = readFileSync("scripts/hostgator/build.sh", "utf8");
  assert.match(rules, /FilesMatch ["']\(\?i\)\\\.html\?\$["']/);
  assert.match(rules, /Cache-Control ["']no-cache, must-revalidate["']/);
  assert.match(rules, /ExpiresByType text\/css ["']access plus 1 year["']/);
  assert.match(rules, /ExpiresByType application\/javascript ["']access plus 1 year["']/);
  assert.match(buildScript, /NEXT_PUBLIC_SITE_URL[^\n]+https:\/\/guillermolopez-music\.com/);
  assert.doesNotMatch(buildScript, /https:\/\/guillermolopezguitar\.com/);
});

function fixture(): string {
  return mkdtempSync(join(tmpdir(), "glg-hostgator-tools-"));
}

function writeBrandIconFixture(root: string): void {
  writeFileSync(
    join(root, "public_html/icon.svg"),
    `<svg><defs><clipPath id="icon"><circle cx="32" cy="32" r="30"/></clipPath></defs><g clip-path="url(#icon)">${Array.from({ length: 6 }, (_, index) => `<line data-guitar-string="${index + 1}" x1="${index}" y1="0" x2="${index}" y2="64"/>`).join("")}<path data-monogram-letter="G"/><path data-monogram-letter="L"/></g></svg>`,
  );
  writeFileSync(join(root, "public_html/apple-icon.png"), "png");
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
    mkdirSync(join(root, "public_html/lessons"), { recursive: true });
    const pendingHtml =
      '<!doctype html><head><link rel="icon" href="/icon.svg?fixture"><link rel="apple-touch-icon" href="/apple-icon.png?fixture"></head><body><main data-runtime-content-state="pending" aria-busy="true"></main>' +
      '<script>self.__metadata="Guillermo Lopez Guitar"</script></body>';
    writeFileSync(join(root, "public_html/index.html"), pendingHtml);
    writeFileSync(join(root, "public_html/events/index.html"), pendingHtml);
    writeFileSync(join(root, "public_html/lessons/index.html"), pendingHtml);
    writeBrandIconFixture(root);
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
    mkdirSync(join(root, "public_html/lessons"), { recursive: true });
    writeFileSync(
      join(root, "public_html/index.html"),
      '<!doctype html><main data-public-site="true">Guillermo Lopez Guitar</main>',
    );
    writeFileSync(
      join(root, "public_html/events/index.html"),
      '<!doctype html><main data-runtime-content-state="pending"></main>',
    );
    writeFileSync(
      join(root, "public_html/lessons/index.html"),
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
