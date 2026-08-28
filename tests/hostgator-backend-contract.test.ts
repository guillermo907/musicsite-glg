import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

type RouteMap = {
  testFiles: string[];
  mappings: Array<{
    source: string;
    phpEndpoint: string;
    status: string;
    tests: string[];
  }>;
};

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const routeMap = JSON.parse(read("hostgator/route-map.json")) as RouteMap;
const application = read("hostgator/api/src/Application.php");
const auth = read("hostgator/api/src/AuthService.php");
const media = read("hostgator/api/src/MediaRepository.php");
const analytics = read("hostgator/api/src/AnalyticsRepository.php");
const content = read("hostgator/api/src/ContentRepository.php");

test("hostgator-backend-contract: route map covers every Next API handler and server action", () => {
  const expected = [
    "src/app/api/health/route.ts#GET",
    "src/app/api/auth/[...nextauth]/route.ts#GET",
    "src/app/api/auth/[...nextauth]/route.ts#POST",
    "src/app/api/analytics/track/route.ts#POST",
    "src/app/api/analytics/data/route.ts#GET",
    "src/app/api/admin/media/route.ts#GET",
    "src/app/api/admin/media/route.ts#POST",
    "src/app/api/admin/media/finalize/route.ts#POST",
    "src/app/actions/site-content.ts#saveSiteContentAction",
    "src/app/actions/site-content.ts#setAnalyticsTrackingAction",
    "src/app/actions/site-content.ts#saveSiteThemeAction",
    "src/app/actions/site-content.ts#restoreThemeRevisionAction",
    "src/app/actions/site-content.ts#restoreStockThemeAction",
    "src/app/actions/site-content.ts#signOutAction",
  ];
  assert.deepEqual(
    routeMap.mappings.map((mapping) => mapping.source).sort(),
    expected.sort(),
  );
  assert.ok(routeMap.mappings.every((mapping) => mapping.status === "implemented"));
  assert.ok(routeMap.mappings.every((mapping) => mapping.tests.length > 0));
});

test("hostgator-backend-contract: mapped routes exist in the PHP front controller", () => {
  for (const mapping of routeMap.mappings) {
    for (const endpoint of mapping.phpEndpoint.split(";").map((part) => part.trim())) {
      const match = endpoint.match(/(?:GET|POST|PUT|PATCH|DELETE) (\/api\/[^ (]+)/);
      assert.ok(match, `invalid endpoint declaration: ${endpoint}`);
      assert.ok(application.includes(`'${match[1]}'`), `${match[1]} is absent from Application.php`);
    }
  }
});

test("hostgator-backend-contract: auth uses PKCE, strict sessions, allowlists, CSRF, and rate limiting", () => {
  assert.match(auth, /code_challenge_method[^\n]+S256/);
  assert.match(auth, /session\.use_strict_mode/);
  assert.match(auth, /session_regenerate_id\(true\)/);
  assert.match(auth, /hash_equals\(\$this->csrfToken\(\), \$provided\)/);
  assert.match(auth, /email_verified/);
  assert.match(auth, /rate_limits/);
  assert.doesNotMatch(auth, /localStorage|Access-Control-Allow-Origin:\s*\*/);
  assert.match(application, /HTTP_ORIGIN/);
  assert.match(application, /adminMutation\(\)/);
  assert.match(application, /\/api\/auth\/logout[\s\S]*adminMutation\(\)/);
});

test("hostgator-backend-contract: media hardening and compensating cleanup are present", () => {
  assert.match(media, /new \\finfo\(FILEINFO_MIME_TYPE\)/);
  assert.match(media, /signatureMatches/);
  assert.match(media, /is_uploaded_file/);
  assert.match(media, /move_uploaded_file/);
  assert.match(media, /DELETE FROM media_assets WHERE id/);
  assert.match(media, /@unlink\(\$destination\)/);
  const uploadRules = read("hostgator/uploads/.htaccess");
  assert.match(uploadRules, /RemoveHandler/);
  assert.match(uploadRules, /Require all denied/);
  assert.match(uploadRules, /X-Content-Type-Options/);
});

test("hostgator-backend-contract: analytics enforces the existing event schema", () => {
  for (const value of ["pageView", "videoPlay", "sectionView", "timeSpent"]) {
    assert.ok(analytics.includes(`'${value}'`));
  }
  for (const value of ["hero", "services", "gallery", "events", "bio", "contact"]) {
    assert.ok(analytics.includes(`'${value}'`));
  }
  assert.match(analytics, /count\(\$eventsValue\) > 100/);
  assert.match(analytics, /duration[\s\S]*86400/);
  assert.match(analytics, /INSERT INTO analytics_events/);
  assert.match(analytics, /visitor_emails/);
});

test("hostgator-backend-contract: content saves preserve theme and provide ordered media synchronization", () => {
  assert.match(content, /Content saves must never overwrite/);
  assert.match(content, /themeHistory/);
  assert.match(content, /FOR UPDATE/);
  assert.match(content, /version = :current_version/);
  assert.match(content, /selectPhotos/);
  assert.match(content, /syncMediaUsage/);
});

test("hostgator-backend-contract: migration, backup, restore, and secrets guards ship together", () => {
  for (const file of routeMap.testFiles) assert.doesNotThrow(() => read(file));
  const migrator = read("hostgator/api/src/Migrator.php");
  const backup = read("hostgator/bin/backup-database.php");
  const restore = read("hostgator/bin/restore-database.php");
  assert.match(migrator, /Applied migration .* has changed/);
  assert.match(backup, /SHOW TABLES/);
  assert.match(backup, /\.sql\.gz/);
  assert.match(restore, /Guillermo Lopez Guitar data backup/);
  assert.match(read("hostgator/.gitignore"), /config\.local\.php/);
  assert.doesNotMatch(read("hostgator/api/config.local.php.example"), /AIza[0-9A-Za-z_-]{20,}|-----BEGIN .*PRIVATE KEY-----/);
});
