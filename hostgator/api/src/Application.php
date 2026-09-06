<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use Throwable;

final class Application
{
    private ?AuthService $auth = null;
    private readonly ContentRepository $content;
    private readonly MediaRepository $media;
    private readonly AnalyticsRepository $analytics;

    public function __construct(
        private readonly Config $config,
        private readonly Database $database,
    ) {
        $this->content = new ContentRepository($database);
        $this->media = new MediaRepository($config, $database, $this->content);
        $this->analytics = new AnalyticsRepository($database, $this->content);
    }

    public function run(): never
    {
        try {
            $this->dispatch(Http::method(), $this->routePath());
            throw new HttpError(404, 'Not found.');
        } catch (HttpError $error) {
            Http::json(['error' => $error->getMessage()], $error->status, true);
        } catch (Throwable $error) {
            error_log('[hostgator-api] ' . $error->getMessage() . "\n" . $error->getTraceAsString());
            Http::json(['error' => 'The service is temporarily unavailable. Please try again.'], 500, true);
        }
    }

    private function dispatch(string $method, string $path): void
    {
        if ($method === 'GET' && $path === '/api/health') {
            $this->database->pdo()->query('SELECT 1')->fetchColumn();
            Http::json(['ok' => true, 'storageDriver' => 'mysql']);
        }
        if ($method === 'GET' && $path === '/api/public/content') {
            Http::json($this->content->getPublic());
        }
        if ($method === 'GET' && $path === '/api/public/theme.css') {
            $saved = $this->content->get();
            $theme = is_array($saved['content']['theme'] ?? null) ? $saved['content']['theme'] : [];
            $css = ThemeStylesheet::render($theme);
            Http::stylesheet($css, '"' . hash('sha256', $css) . '"');
        }
        if ($method === 'GET' && $path === '/api/auth/session') {
            Http::json($this->auth()->sessionPayload(), 200, true);
        }
        if ($method === 'GET' && $path === '/api/auth/google') {
            $this->auth()->beginGoogle(is_string($_GET['callbackUrl'] ?? null) ? $_GET['callbackUrl'] : '/admin');
        }
        if ($method === 'GET' && $path === '/api/auth/google/callback') {
            $this->auth()->finishGoogle($_GET['state'] ?? null, $_GET['code'] ?? null);
        }
        if ($method === 'POST' && $path === '/api/auth/local-test-login') {
            $body = Http::jsonBody(4096);
            Http::json($this->auth()->localTestLogin($body['email'] ?? null), 200, true);
        }
        if ($method === 'POST' && $path === '/api/auth/logout') {
            $this->adminMutation();
            $this->auth()->logout();
            Http::json(['ok' => true, 'redirectTo' => '/admin/login'], 200, true);
        }
        if ($method === 'POST' && $path === '/api/analytics/track') {
            $this->auth()->rateLimit('analytics-track', 240, 600);
            $body = Http::jsonBody(1048576);
            Http::json($this->analytics->track($body['events'] ?? null));
        }
        if ($method === 'GET' && in_array($path, ['/api/analytics/data', '/api/admin/analytics'], true)) {
            $this->auth()->requireAdmin();
            Http::json($this->analytics->range($_GET['startDate'] ?? null, $_GET['endDate'] ?? null), 200, true);
        }
        if (in_array($method, ['PUT', 'POST'], true) && $path === '/api/admin/content') {
            $this->adminMutation();
            $body = Http::jsonBody($this->config->int('max_json_bytes'));
            $candidate = is_array($body['content'] ?? null) ? $body['content'] : $body;
            $saved = $this->content->saveContent($candidate);
            Http::json([
                'ok' => true,
                'message' => 'Saved. The homepage and preview now use this exact content.',
                'content' => $saved['content'],
                'version' => $saved['version'],
            ], 200, true);
        }
        if (in_array($method, ['PUT', 'PATCH'], true) && $path === '/api/admin/theme') {
            $this->adminMutation();
            $body = Http::jsonBody($this->config->int('max_json_bytes'));
            if (!is_array($body['theme'] ?? null)) throw new HttpError(400, 'The latest theme draft was not included.');
            $saved = $this->content->saveTheme($body['theme']);
            Http::json([
                'ok' => true,
                'message' => $saved['unchanged']
                    ? 'Theme already saved. No duplicate revision was created.'
                    : 'Theme saved. Public routes now use this exact draft.',
                'theme' => $saved['theme'],
                'themeHistory' => $saved['themeHistory'],
                'content' => $saved['content'],
            ], 200, true);
        }
        if ($method === 'POST' && $path === '/api/admin/theme/restore') {
            $this->adminMutation();
            $body = Http::jsonBody(8192);
            $saved = $this->content->restoreTheme(is_string($body['revisionId'] ?? null) ? trim($body['revisionId']) : '');
            Http::json([
                'ok' => true,
                'message' => 'Theme restored. The theme it replaced is now the newest backup.',
                'theme' => $saved['theme'],
                'themeHistory' => $saved['themeHistory'],
            ], 200, true);
        }
        if ($method === 'POST' && $path === '/api/admin/theme/stock') {
            $this->adminMutation();
            $saved = $this->content->restoreStockTheme();
            Http::json([
                'ok' => true,
                'message' => $saved['unchanged']
                    ? 'Stock theme is already active. No duplicate revision was created.'
                    : 'Stock theme restored. The theme it replaced is now the newest backup.',
                'theme' => $saved['theme'],
                'themeHistory' => $saved['themeHistory'],
            ], 200, true);
        }
        if (in_array($method, ['PATCH', 'POST'], true) && $path === '/api/admin/analytics/settings') {
            $this->adminMutation();
            $body = Http::jsonBody(4096);
            if (!is_bool($body['enabled'] ?? null)) throw new HttpError(400, 'Analytics tracking received an invalid setting.');
            $saved = $this->content->setAnalyticsEnabled($body['enabled']);
            Http::json([
                'ok' => true,
                'enabled' => $body['enabled'],
                'message' => $body['enabled'] ? 'Analytics tracking is active.' : 'Analytics tracking is completely off.',
                'content' => $saved['content'],
            ], 200, true);
        }
        if ($method === 'GET' && $path === '/api/admin/media') {
            $this->auth()->requireAdmin();
            Http::json(['media' => $this->media->list()], 200, true);
        }
        if ($method === 'POST' && $path === '/api/admin/media') {
            $this->adminMutation();
            $files = $_FILES['file'] ?? null;
            if (!is_array($files) || is_array($files['name'] ?? null)) {
                throw new HttpError(400, 'Upload exactly one media file at a time.');
            }
            $asset = $this->media->upload($files, $_POST['title'] ?? null);
            Http::json(['media' => $asset], 201, true);
        }
        if ($method === 'POST' && $path === '/api/admin/media/finalize') {
            $this->adminMutation();
            $body = Http::jsonBody(16384);
            Http::json(['media' => $this->media->finalizeLocal($body['assetId'] ?? $body['id'] ?? null, $body['pathname'] ?? null)], 201, true);
        }
        if ($method === 'POST' && $path === '/api/admin/media/youtube') {
            $this->adminMutation();
            $body = Http::jsonBody(16384);
            Http::json($this->media->addYoutube($body['url'] ?? null, $body['title'] ?? null), 201, true);
        }
        if ($method === 'PATCH' && $path === '/api/admin/media/order') {
            $this->adminMutation();
            $body = Http::jsonBody(262144);
            $videoIds = $this->stringList($body['videoIds'] ?? []);
            $photoUrls = array_key_exists('photoUrls', $body) ? $this->stringList($body['photoUrls']) : null;
            $saved = $this->content->saveMediaOrder($videoIds, $photoUrls);
            Http::json(['ok' => true, 'message' => 'Media order saved.', 'content' => $saved['content']], 200, true);
        }

        throw new HttpError(404, 'Not found.');
    }

    private function adminMutation(): void
    {
        $this->auth()->requireAdmin();
        $this->auth()->requireCsrf();
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        if (is_string($origin) && $origin !== '' && rtrim($origin, '/') !== $this->config->string('app_url')) {
            throw new HttpError(403, 'Cross-origin admin requests are not allowed.');
        }
    }

    private function auth(): AuthService
    {
        return $this->auth ??= new AuthService($this->config, $this->database);
    }

    /** @return list<string> */
    private function stringList(mixed $value): array
    {
        if (!is_array($value) || !array_is_list($value) || count($value) > 500) {
            throw new HttpError(400, 'Media order must be a list.');
        }
        $result = [];
        foreach ($value as $item) {
            if (!is_string($item) || $item === '' || strlen($item) > 2048) {
                throw new HttpError(400, 'Media order contains an invalid item.');
            }
            $result[] = $item;
        }
        return array_values(array_unique($result));
    }

    private function routePath(): string
    {
        $route = $_GET['route'] ?? null;
        if (is_string($route) && $route !== '') return '/' . ltrim($route, '/');
        $path = Http::path();
        $path = preg_replace('#/index\.php(?=/|$)#', '', $path) ?? $path;
        return rtrim($path, '/') ?: '/';
    }
}
