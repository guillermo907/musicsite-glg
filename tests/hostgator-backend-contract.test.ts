import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

type RouteMap = {
  testFiles: string[];
  implementation: string;
  routes: Array<{
    methods: string[];
    path: string;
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
const themeStylesheet = read("hostgator/api/src/ThemeStylesheet.php");

test("hostgator-backend-contract: canonical PHP route map covers every public operation", () => {
  const expected = [
    "GET /api/health", "GET /api/public/content", "GET /api/public/theme.css", "GET /api/auth/session",
    "GET /api/auth/google", "GET /api/auth/google/callback",
    "POST /api/auth/local-test-login", "POST /api/auth/logout",
    "POST /api/analytics/track", "GET /api/analytics/data",
    "GET /api/admin/analytics", "PUT /api/admin/content",
    "POST /api/admin/content", "PUT /api/admin/theme", "PATCH /api/admin/theme",
    "POST /api/admin/theme/restore", "POST /api/admin/theme/stock",
    "PATCH /api/admin/analytics/settings", "POST /api/admin/analytics/settings",
    "GET /api/admin/media", "POST /api/admin/media",
    "POST /api/admin/media/finalize", "POST /api/admin/media/youtube",
    "PATCH /api/admin/media/order",
  ];
  assert.deepEqual(
    routeMap.routes.flatMap((route) =>
      route.methods.map((method) => `${method} ${route.path}`),
    ).sort(),
    expected.sort(),
  );
  assert.equal(routeMap.implementation, "hostgator/api/src/Application.php");
  assert.ok(routeMap.routes.every((route) => route.tests.length > 0));
});

test("hostgator-backend-contract: mapped routes exist in the PHP front controller", () => {
  for (const route of routeMap.routes) {
    assert.ok(application.includes(`'${route.path}'`), `${route.path} is absent from Application.php`);
  }
  assert.doesNotMatch(application, /@vercel\/blob|BLOB_READ_WRITE_TOKEN|next-auth/i);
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
  assert.match(analytics, /'visitorEmails'\s*=>\s*\(object\) \$visitorEmails/);
});

test("hostgator-backend-contract: content saves preserve theme and provide ordered media synchronization", () => {
  assert.match(content, /Content saves must never overwrite/);
  assert.match(content, /themeHistory/);
  assert.match(content, /function getPublic\(\)/);
  assert.match(content, /unset\(\$saved\['content'\]\['themeHistory'\]\)/);
  assert.match(application, /\/api\/public\/content'[\s\S]*?getPublic\(\)/);
  assert.match(content, /FOR UPDATE/);
  assert.match(content, /version = :current_version/);
  assert.match(content, /selectPhotos/);
  assert.match(content, /syncMediaUsage/);
  assert.match(themeStylesheet, /'useThemePalette'\s*=>\s*true/);
  assert.match(themeStylesheet, /is_bool\(\$shapes\['useThemePalette'\]/);
  assert.match(themeStylesheet, /--shape-theme-palette/);
  assert.match(content, /Theme favicon has an invalid/);
  assert.match(themeStylesheet, /--favicon-shape/);
  assert.match(themeStylesheet, /--favicon-figure/);
  assert.match(themeStylesheet, /--favicon-color-scheme/);
  assert.match(themeStylesheet, /--favicon-font-style/);
  assert.match(themeStylesheet, /--favicon-show-letters/);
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
