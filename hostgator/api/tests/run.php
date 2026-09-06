<?php
declare(strict_types=1);

use GLG\Hostgator\AnalyticsRepository;
use GLG\Hostgator\AuthService;
use GLG\Hostgator\Config;
use GLG\Hostgator\ContentRepository;
use GLG\Hostgator\Database;
use GLG\Hostgator\HttpError;
use GLG\Hostgator\MediaRepository;
use GLG\Hostgator\Migrator;
use GLG\Hostgator\Security;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$api = dirname(__DIR__);
require_once $api . '/src/Support.php';
require_once $api . '/src/Migrator.php';
require_once $api . '/src/ContentRepository.php';
require_once $api . '/src/AuthService.php';
require_once $api . '/src/MediaRepository.php';
require_once $api . '/src/AnalyticsRepository.php';

$assertions = 0;
$assert = static function (bool $condition, string $message) use (&$assertions): void {
    $assertions++;
    if (!$condition) throw new RuntimeException("Assertion failed: {$message}");
};
$expectHttp = static function (int $status, callable $callback, string $message) use ($assert): void {
    try {
        $callback();
    } catch (HttpError $error) {
        $assert($error->status === $status, $message . " (received {$error->status})");
        return;
    }
    throw new RuntimeException("Expected HTTP {$status}: {$message}");
};

try {
    // Pure security unit coverage runs even when no integration database was supplied.
    $assert(Security::callbackPath('https://evil.example/admin') === '/admin', 'external OAuth callbacks are rejected');
    $assert(Security::callbackPath('//evil.example') === '/admin', 'protocol-relative OAuth callbacks are rejected');
    $assert(Security::callbackPath('/admin?tab=content') === '/admin', 'OAuth callbacks are constrained to a local path');
    $assert(Security::normalizedEmail(' ADMIN@Example.COM ') === 'admin@example.com', 'email normalization is stable');
    $assert(Security::normalizedEmail('<script>') === null, 'invalid email is rejected');
    $assert(Security::isoUtc('2026-08-27T01:02:03-06:00') === '2026-08-27T07:02:03.000Z', 'timestamps normalize to UTC');

    $dsn = getenv('HOSTGATOR_TEST_DSN');
    if (!is_string($dsn) || $dsn === '') {
        fwrite(STDOUT, "HostGator PHP unit tests passed ({$assertions} assertions); MySQL integration skipped (set HOSTGATOR_TEST_DSN).\n");
        exit(0);
    }
    if (!preg_match('/(?:^|;)dbname=glg_hostgator_test(?:;|$)/', $dsn)) {
        throw new RuntimeException('Refusing to run: HOSTGATOR_TEST_DSN must target exactly glg_hostgator_test.');
    }

    putenv('DB_DSN=' . $dsn);
    putenv('DB_USER=' . (getenv('HOSTGATOR_TEST_DB_USER') ?: 'root'));
    putenv('DB_PASSWORD=' . (getenv('HOSTGATOR_TEST_DB_PASSWORD') ?: ''));
    putenv('SESSION_SECRET=hostgator-integration-secret-at-least-32-characters');
    putenv('ADMIN_EMAILS=integration@example.com');
    putenv('LOCAL_TEST_LOGIN=true');
    putenv('APP_URL=http://127.0.0.1');
    putenv('SESSION_NAME=glg_integration');

    $config = Config::load($api . '/config.local.php');
    $database = new Database($config);
    $pdo = $database->pdo();
    (new Migrator($pdo, $api . '/migrations'))->apply();
    $pdo->exec('SET FOREIGN_KEY_CHECKS=0');
    foreach (['analytics_events', 'visitor_emails', 'rate_limits', 'media_assets', 'site_documents', 'settings', 'admins'] as $table) {
        $pdo->exec("TRUNCATE TABLE `{$table}`");
    }
    $pdo->exec('SET FOREIGN_KEY_CHECKS=1');

    $seedPath = dirname(__DIR__, 3) . '/data/site-content.json';
    $seedRaw = file_get_contents($seedPath);
    $assert(is_string($seedRaw) && strlen($seedRaw) > 1000, 'canonical content seed is available');
    $seed = json_decode((string) $seedRaw, true, 128, JSON_THROW_ON_ERROR);
    $insertDocument = $pdo->prepare("INSERT INTO site_documents (name, document_json, version) VALUES ('site-content', :document, 1)");
    $insertDocument->execute(['document' => $seedRaw]);
    $insertStock = $pdo->prepare("INSERT INTO settings (setting_key, setting_json) VALUES ('stock_theme', :theme)");
    $insertStock->execute(['theme' => json_encode($seed['theme'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
    $pdo->prepare("INSERT INTO admins (email, display_name, active) VALUES ('integration@example.com', 'Integration Admin', 1)")->execute();

    $content = new ContentRepository($database);
    $analytics = new AnalyticsRepository($database, $content);
    $media = new MediaRepository($config, $database, $content);

    // Content/theme persistence, large embedded wallpaper, history, and restore.
    $initial = $content->get();
    $assert(($initial['content']['siteTitle'] ?? '') !== '', 'content loads');
    $assert(strlen(json_encode($initial['content'], JSON_THROW_ON_ERROR)) > 1024 * 1024, 'existing large content is accepted');
    $public = $content->getPublic();
    $assert(!array_key_exists('themeHistory', $public['content']), 'public content omits admin-only theme history');
    $assert(
        strlen(json_encode($public['content'], JSON_THROW_ON_ERROR)) < strlen(json_encode($initial['content'], JSON_THROW_ON_ERROR)) / 2,
        'public content removes the multi-wallpaper history payload',
    );
    $edited = $initial['content'];
    $edited['siteTitle'] = "SQL ' injection <script> remains inert data";
    $savedContent = $content->saveContent($edited);
    $assert($savedContent['content']['siteTitle'] === $edited['siteTitle'], 'prepared content save/reload preserves inert text');
    $theme = $savedContent['content']['theme'];
    $originalAccent = $theme['accent'];
    $theme['accent'] = '#123456';
    $savedTheme = $content->saveTheme($theme);
    $assert($savedTheme['theme']['accent'] === '#123456', 'theme saves');
    $assert(count($savedTheme['themeHistory']) >= 1 && count($savedTheme['themeHistory']) <= 3, 'theme history retains no more than three revisions');
    $assert(($savedTheme['themeHistory'][0]['theme']['accent'] ?? '') === $originalAccent, 'theme history stores the immediately prior theme first');
    $restored = $content->restoreTheme((string) $savedTheme['themeHistory'][0]['id']);
    $assert($restored['theme']['accent'] === $originalAccent, 'theme revision restores');
    $stock = $content->restoreStockTheme();
    $assert(is_array($stock['theme']), 'stock theme restores');

    // Tracking off means no writes; on stores page/time/email and returns ranges in UTC.
    $content->setAnalyticsEnabled(false);
    $disabled = $analytics->track([[
        'visitorId' => 'fp_disabled', 'timestamp' => gmdate('c'), 'page' => 'home', 'eventType' => 'pageView',
    ]]);
    $assert(($disabled['disabled'] ?? false) === true, 'analytics toggle prevents collection');
    $content->setAnalyticsEnabled(true);
    $emptyRange = $analytics->range('2000-01-01T00:00:00.000Z', '2000-01-01T23:59:59.999Z');
    $emptyJson = json_encode($emptyRange, JSON_THROW_ON_ERROR);
    $assert(str_contains($emptyJson, '"visitorEmails":{}'), 'empty visitor email map serializes as a JSON object');
    $now = gmdate('Y-m-d\TH:i:s.000\Z');
    $tracked = $analytics->track([
        ['visitorId' => 'fp_test', 'timestamp' => $now, 'page' => 'home', 'eventType' => 'pageView', 'email' => 'visitor@example.com'],
        ['visitorId' => 'fp_test', 'timestamp' => $now, 'page' => 'home', 'eventType' => 'timeSpent', 'section' => 'hero', 'duration' => 12.5],
        ['visitorId' => 'fp_test', 'timestamp' => $now, 'page' => 'home', 'eventType' => 'timeSpent', 'section' => 'bad', 'duration' => 999],
    ]);
    $assert($tracked['count'] === 2, 'valid analytics events are stored and malformed events are discarded');
    $range = $analytics->range(gmdate('Y-m-d\T00:00:00.000\Z'), gmdate('Y-m-d\T23:59:59.999\Z'));
    $assert(count($range['events']) === 2, 'analytics range returns stored events');
    $assert(($range['events'][1]['duration'] ?? null) === 12.5, 'time-spent duration is stored');
    $assert((((array) $range['visitorEmails'])['fp_test'] ?? '') === 'visitor@example.com', 'visitor email association is stored');
    $expectHttp(400, fn() => $analytics->range("' OR 1=1 --", gmdate('c')), 'SQL injection date is rejected before query');

    // YouTube, automatic selected-performance insertion, and photo activation/order.
    $youtube = $media->addYoutube('https://youtu.be/dQw4w9WgXcQ', 'Integration performance');
    $assert(($youtube['video']['sourceType'] ?? '') === 'youtube', 'YouTube URL is normalized');
    $afterYoutube = $content->get()['content'];
    $youtubeId = $youtube['video']['id'];
    $assert(in_array($youtubeId, array_column($afterYoutube['videos'], 'id'), true), 'new YouTube performance is selected automatically');
    $sameYoutube = $media->addYoutube('https://youtu.be/dQw4w9WgXcQ', 'Duplicate ignored');
    $assert(($sameYoutube['media']['id'] ?? '') === ($youtube['media']['id'] ?? ''), 'adding the same YouTube URL is idempotent');
    $expectHttp(400, fn() => $media->addYoutube('https://evil.example/watch?v=dQw4w9WgXcQ', 'Bad'), 'lookalike YouTube host is rejected');
    $photoId = Security::uuid();
    $photoUrl = '/uploads/images/2026-08-27/integration.jpg';
    $pdo->prepare(
        "INSERT INTO media_assets (id, kind, url, pathname, filename, original_name, content_type, size_bytes, title, references_json) "
        . "VALUES (:id, 'image', :url, 'uploads/images/2026-08-27/integration.jpg', 'integration.jpg', 'integration.jpg', 'image/jpeg', 100, 'Integration photo', '[]')",
    )->execute(['id' => $photoId, 'url' => $photoUrl]);
    $ordered = $content->saveMediaOrder([$youtubeId], [$photoUrl]);
    $assert(($ordered['content']['videos'][0]['id'] ?? '') === $youtubeId, 'selected-performance order persists');
    $assert(($ordered['content']['gallery'][0]['image'] ?? '') === $photoUrl, 'inactive uploaded photo can be activated and ordered');

    // Session authorization and CSRF checks at service level.
    $_SERVER['REMOTE_ADDR'] = '127.0.0.1';
    $auth = new AuthService($config, $database);
    $session = $auth->localTestLogin('integration@example.com');
    $assert($session['authenticated'] === true, 'local integration admin login works only when enabled');
    $_SERVER['HTTP_X_CSRF_TOKEN'] = 'wrong';
    $expectHttp(403, fn() => $auth->requireCsrf(), 'wrong CSRF token is rejected');
    $_SERVER['HTTP_X_CSRF_TOKEN'] = $session['csrfToken'];
    $auth->requireCsrf();
    $assert($auth->requireAdmin()['email'] === 'integration@example.com', 'admin session authorizes');

    // Missing/outage configuration is sanitized and does not touch any other database.
    putenv('DB_DSN=mysql:host=127.0.0.1;dbname=glg_hostgator_test_missing;charset=utf8mb4');
    $broken = new Database(Config::load($api . '/config.local.php'));
    try {
        $broken->pdo();
        throw new RuntimeException('Expected database outage.');
    } catch (RuntimeException $error) {
        $assert($error->getMessage() === 'The site database is temporarily unavailable.', 'database outage returns a sanitized error');
    }
    putenv('DB_DSN=' . $dsn);

    fwrite(STDOUT, "HostGator PHP/MySQL integration tests passed ({$assertions} assertions).\n");
    exit(0);
} catch (Throwable $error) {
    fwrite(STDERR, $error->getMessage() . "\n" . $error->getTraceAsString() . "\n");
    exit(1);
}
