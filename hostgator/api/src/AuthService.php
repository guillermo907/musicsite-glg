<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use PDO;
use RuntimeException;
use Throwable;

final class AuthService
{
    public function __construct(
        private readonly Config $config,
        private readonly Database $database,
    ) {
        $this->startSession();
    }

    /** @return array{authenticated:bool,user:array{email:string,name:string}|null,csrfToken:string} */
    public function sessionPayload(): array
    {
        $user = $this->user();
        return [
            'authenticated' => $user !== null,
            'user' => $user,
            'csrfToken' => $this->csrfToken(),
        ];
    }

    /** @return array{email:string,name:string}|null */
    public function user(): ?array
    {
        $email = Security::normalizedEmail($_SESSION['admin_email'] ?? null);
        if ($email === null || !$this->isAllowedAdmin($email)) {
            unset($_SESSION['admin_email'], $_SESSION['admin_name']);
            return null;
        }
        return [
            'email' => $email,
            'name' => is_string($_SESSION['admin_name'] ?? null) ? (string) $_SESSION['admin_name'] : '',
        ];
    }

    /** @return array{email:string,name:string} */
    public function requireAdmin(): array
    {
        $user = $this->user();
        if ($user === null) {
            throw new HttpError(401, 'Unauthorized');
        }
        return $user;
    }

    public function requireCsrf(): void
    {
        $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($provided) || !hash_equals($this->csrfToken(), $provided)) {
            throw new HttpError(403, 'The security token is missing or expired. Reload and try again.');
        }
    }

    public function beginGoogle(string $callbackUrl): never
    {
        $this->rateLimit('oauth-start', 30, 600);
        $clientId = $this->config->string('google_client_id');
        $appUrl = $this->config->string('app_url');
        if ($clientId === '' || $appUrl === '') {
            throw new HttpError(503, 'Google admin sign-in has not been configured.');
        }
        $state = $this->base64Url(random_bytes(32));
        $verifier = $this->base64Url(random_bytes(48));
        $_SESSION['oauth_state'] = $state;
        $_SESSION['oauth_verifier'] = $verifier;
        $_SESSION['oauth_callback'] = Security::callbackPath($callbackUrl);
        $_SESSION['oauth_started_at'] = time();

        $params = [
            'client_id' => $clientId,
            'redirect_uri' => $appUrl . '/api/auth/google/callback',
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'code_challenge' => $this->base64Url(hash('sha256', $verifier, true)),
            'code_challenge_method' => 'S256',
            'prompt' => 'select_account',
        ];
        Http::redirect('https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986));
    }

    public function finishGoogle(mixed $state, mixed $code): never
    {
        $this->rateLimit('oauth-callback', 30, 600);
        $expected = $_SESSION['oauth_state'] ?? null;
        $started = (int) ($_SESSION['oauth_started_at'] ?? 0);
        if (!is_string($state) || !is_string($expected) || !hash_equals($expected, $state) || time() - $started > 600) {
            $this->clearOauth();
            throw new HttpError(400, 'The sign-in request expired. Please start again.');
        }
        if (!is_string($code) || $code === '' || strlen($code) > 4096) {
            $this->clearOauth();
            throw new HttpError(400, 'Google did not return a valid authorization code.');
        }
        $verifier = is_string($_SESSION['oauth_verifier'] ?? null) ? $_SESSION['oauth_verifier'] : '';
        $callback = Security::callbackPath($_SESSION['oauth_callback'] ?? '/admin');
        $token = $this->httpForm('https://oauth2.googleapis.com/token', [
            'client_id' => $this->config->string('google_client_id'),
            'client_secret' => $this->config->string('google_client_secret'),
            'code' => $code,
            'code_verifier' => $verifier,
            'grant_type' => 'authorization_code',
            'redirect_uri' => $this->config->string('app_url') . '/api/auth/google/callback',
        ]);
        $accessToken = is_string($token['access_token'] ?? null) ? $token['access_token'] : '';
        if ($accessToken === '') {
            $this->clearOauth();
            throw new HttpError(401, 'Google sign-in could not be verified.');
        }
        $profile = $this->httpJson('https://openidconnect.googleapis.com/v1/userinfo', [
            'Authorization: Bearer ' . $accessToken,
        ]);
        $email = Security::normalizedEmail($profile['email'] ?? null);
        if ($email === null || ($profile['email_verified'] ?? false) !== true || !$this->isAllowedAdmin($email)) {
            $this->clearOauth();
            throw new HttpError(403, 'This Google account is not authorized for the admin panel.');
        }
        $name = is_string($profile['name'] ?? null) ? trim(substr($profile['name'], 0, 160)) : '';
        session_regenerate_id(true);
        $_SESSION['admin_email'] = $email;
        $_SESSION['admin_name'] = $name;
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        $this->clearOauth();
        $this->recordLogin($email, $name);
        Http::redirect($callback);
    }

    public function logout(): void
    {
        $this->requireCsrf();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => 'Lax',
            ]);
        }
        session_destroy();
    }

    /** Local-only helper for the PHP/MySQL integration suite. */
    public function localTestLogin(mixed $email): array
    {
        $server = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        if (!$this->config->bool('local_test_login') || !in_array($server, ['127.0.0.1', '::1'], true)) {
            throw new HttpError(404, 'Not found.');
        }
        $normalized = Security::normalizedEmail($email);
        if ($normalized === null || !$this->isAllowedAdmin($normalized)) {
            throw new HttpError(403, 'Unauthorized');
        }
        session_regenerate_id(true);
        $_SESSION['admin_email'] = $normalized;
        $_SESSION['admin_name'] = 'Local integration test';
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        return $this->sessionPayload();
    }

    public function rateLimit(string $bucket, int $limit, int $windowSeconds): void
    {
        $address = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        $identity = hash_hmac('sha256', $address, $this->config->string('session_secret'));
        $key = $bucket . ':' . $identity;
        $pdo = $this->database->pdo();
        $pdo->prepare('DELETE FROM rate_limits WHERE expires_at < UTC_TIMESTAMP()')->execute();
        $statement = $pdo->prepare('SELECT request_count, expires_at FROM rate_limits WHERE bucket_key = :bucket LIMIT 1');
        $statement->execute(['bucket' => $key]);
        $row = $statement->fetch();
        if (is_array($row) && strtotime((string) $row['expires_at'] . ' UTC') > time()) {
            if ((int) $row['request_count'] >= $limit) {
                throw new HttpError(429, 'Too many requests. Please try again later.');
            }
            $pdo->prepare('UPDATE rate_limits SET request_count = request_count + 1 WHERE bucket_key = :bucket')->execute(['bucket' => $key]);
            return;
        }
        $expires = gmdate('Y-m-d H:i:s', time() + $windowSeconds);
        $pdo->prepare(
            'INSERT INTO rate_limits (bucket_key, request_count, expires_at) VALUES (:bucket, 1, :expires) '
            . 'ON DUPLICATE KEY UPDATE request_count = 1, expires_at = VALUES(expires_at)',
        )->execute(['bucket' => $key, 'expires' => $expires]);
    }

    private function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) return;
        $secure = str_starts_with($this->config->string('app_url'), 'https://')
            || (($_SERVER['HTTPS'] ?? '') !== '' && ($_SERVER['HTTPS'] ?? '') !== 'off');
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.cookie_httponly', '1');
        session_name($this->config->string('session_name') ?: 'glg_admin');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }

    private function csrfToken(): string
    {
        if (!is_string($_SESSION['csrf_token'] ?? null) || strlen($_SESSION['csrf_token']) < 32) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }

    private function isAllowedAdmin(string $email): bool
    {
        $configured = $this->config->strings('admin_emails');
        if (in_array($email, $configured, true)) return true;
        try {
            $statement = $this->database->pdo()->prepare('SELECT active FROM admins WHERE email = :email LIMIT 1');
            $statement->execute(['email' => $email]);
            return (int) $statement->fetchColumn() === 1;
        } catch (Throwable) {
            return false;
        }
    }

    private function recordLogin(string $email, string $name): void
    {
        $statement = $this->database->pdo()->prepare(
            'INSERT INTO admins (email, display_name, active, last_login_at) VALUES (:email, :name, 1, UTC_TIMESTAMP(6)) '
            . 'ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), last_login_at = UTC_TIMESTAMP(6)',
        );
        $statement->execute(['email' => $email, 'name' => $name]);
    }

    private function clearOauth(): void
    {
        unset($_SESSION['oauth_state'], $_SESSION['oauth_verifier'], $_SESSION['oauth_callback'], $_SESSION['oauth_started_at']);
    }

    /** @param array<string,string> $fields @return array<string,mixed> */
    private function httpForm(string $url, array $fields): array
    {
        return $this->httpRequest($url, ['Content-Type: application/x-www-form-urlencoded'], http_build_query($fields, '', '&', PHP_QUERY_RFC3986));
    }

    /** @param list<string> $headers @return array<string,mixed> */
    private function httpJson(string $url, array $headers): array
    {
        return $this->httpRequest($url, $headers, null);
    }

    /** @param list<string> $headers @return array<string,mixed> */
    private function httpRequest(string $url, array $headers, ?string $body): array
    {
        if (function_exists('curl_init')) {
            $curl = curl_init($url);
            curl_setopt_array($curl, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_TIMEOUT => 12,
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_POST => $body !== null,
                CURLOPT_POSTFIELDS => $body,
            ]);
            $response = curl_exec($curl);
            $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
            curl_close($curl);
        } else {
            $context = stream_context_create(['http' => [
                'method' => $body === null ? 'GET' : 'POST',
                'header' => implode("\r\n", $headers),
                'content' => $body ?? '',
                'timeout' => 12,
                'ignore_errors' => true,
            ]]);
            $response = @file_get_contents($url, false, $context);
            $statusLine = $http_response_header[0] ?? '';
            preg_match('/\s(\d{3})\s/', $statusLine, $match);
            $status = isset($match[1]) ? (int) $match[1] : 0;
        }
        if (!is_string($response) || $status < 200 || $status >= 300) {
            error_log('[oauth] Google endpoint failed with status ' . $status);
            throw new HttpError(502, 'Google sign-in is temporarily unavailable.');
        }
        try {
            $decoded = json_decode($response, true, 32, JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            throw new HttpError(502, 'Google returned an invalid sign-in response.');
        }
        return is_array($decoded) ? $decoded : [];
    }

    private function base64Url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
