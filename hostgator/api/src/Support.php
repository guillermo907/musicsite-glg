<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use PDOException;
use RuntimeException;
use Throwable;

final class Config
{
    /** @param array<string,mixed> $values */
    private function __construct(private readonly array $values) {}

    public static function load(string $localPath): self
    {
        $local = is_file($localPath) ? require $localPath : [];
        if (!is_array($local)) {
            throw new RuntimeException('HostGator configuration must return an array.');
        }

        $env = static fn(string $name, mixed $fallback = null): mixed =>
            (($value = getenv($name)) !== false && $value !== '') ? $value : $fallback;
        $emails = $local['admin_emails'] ?? $env('ADMIN_EMAILS', $env('ADMIN_EMAIL', ''));
        if (is_string($emails)) {
            $emails = array_values(array_filter(array_map('trim', explode(',', strtolower($emails)))));
        }

        $defaults = [
            'app_url' => rtrim((string) $env('APP_URL', ''), '/'),
            'db_dsn' => (string) $env('DB_DSN', ''),
            'db_user' => (string) $env('DB_USER', ''),
            'db_password' => (string) $env('DB_PASSWORD', ''),
            'session_name' => (string) $env('SESSION_NAME', 'glg_admin'),
            'session_secret' => (string) $env('SESSION_SECRET', ''),
            'admin_emails' => is_array($emails) ? $emails : [],
            'google_client_id' => (string) $env('GOOGLE_CLIENT_ID', ''),
            'google_client_secret' => (string) $env('GOOGLE_CLIENT_SECRET', ''),
            'upload_directory' => (string) $env('UPLOAD_DIRECTORY', dirname(__DIR__, 2) . '/uploads'),
            'upload_public_base_url' => (string) $env('UPLOAD_PUBLIC_BASE_URL', '/uploads'),
            'max_image_bytes' => 15 * 1024 * 1024,
            'max_video_bytes' => 100 * 1024 * 1024,
            'max_json_bytes' => 8 * 1024 * 1024,
            'local_test_login' => filter_var($env('LOCAL_TEST_LOGIN', false), FILTER_VALIDATE_BOOL),
        ];

        return new self(array_replace($defaults, $local));
    }

    public function string(string $key): string
    {
        return trim((string) ($this->values[$key] ?? ''));
    }

    public function int(string $key): int
    {
        return (int) ($this->values[$key] ?? 0);
    }

    public function bool(string $key): bool
    {
        return (bool) ($this->values[$key] ?? false);
    }

    /** @return list<string> */
    public function strings(string $key): array
    {
        $value = $this->values[$key] ?? [];
        return is_array($value)
            ? array_values(array_filter(array_map(static fn(mixed $item): string => strtolower(trim((string) $item)), $value)))
            : [];
    }

    public function assertRuntime(): void
    {
        foreach (['db_dsn', 'db_user', 'session_secret'] as $required) {
            if ($this->string($required) === '') {
                throw new RuntimeException("Missing required HostGator setting: {$required}.");
            }
        }
        if (strlen($this->string('session_secret')) < 32) {
            throw new RuntimeException('SESSION_SECRET must contain at least 32 characters.');
        }
    }
}

final class Database
{
    private ?PDO $pdo = null;

    public function __construct(private readonly Config $config) {}

    public function pdo(): PDO
    {
        if ($this->pdo instanceof PDO) {
            return $this->pdo;
        }
        $this->config->assertRuntime();
        try {
            $this->pdo = new PDO(
                $this->config->string('db_dsn'),
                $this->config->string('db_user'),
                $this->config->string('db_password'),
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ],
            );
        } catch (PDOException $error) {
            error_log('[database] ' . $error->getMessage());
            throw new RuntimeException('The site database is temporarily unavailable.');
        }
        return $this->pdo;
    }

    /** @template T @param callable(PDO):T $callback @return T */
    public function transaction(callable $callback): mixed
    {
        $pdo = $this->pdo();
        $pdo->beginTransaction();
        try {
            $result = $callback($pdo);
            $pdo->commit();
            return $result;
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    }
}

final class HttpError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

final class Http
{
    /** @return array<string,mixed> */
    public static function jsonBody(int $maxBytes = 2097152): array
    {
        $length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($length > $maxBytes) {
            throw new HttpError(413, 'The request payload is too large.');
        }
        $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
        if ($raw === false || strlen($raw) > $maxBytes) {
            throw new HttpError(413, 'The request payload is too large.');
        }
        try {
            $value = json_decode($raw === '' ? '{}' : $raw, true, 128, JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            throw new HttpError(400, 'The request body must contain valid JSON.');
        }
        if (!is_array($value)) {
            throw new HttpError(400, 'The request body must be a JSON object.');
        }
        return $value;
    }

    /** @param array<string,mixed> $payload */
    public static function json(array $payload, int $status = 200, bool $private = false): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header($private ? 'Cache-Control: private, no-store' : 'Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        exit;
    }

    public static function redirect(string $location): never
    {
        header('Cache-Control: no-store');
        header('Location: ' . $location, true, 302);
        exit;
    }

    public static function stylesheet(string $css, string $etag): never
    {
        header('ETag: ' . $etag);
        header('Cache-Control: public, no-cache, must-revalidate');
        header('Expires: 0');
        header('X-Content-Type-Options: nosniff');
        if (is_string($_SERVER['HTTP_IF_NONE_MATCH'] ?? null)
            && trim((string) $_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
            http_response_code(304);
            exit;
        }
        http_response_code(200);
        header('Content-Type: text/css; charset=utf-8');
        echo $css;
        exit;
    }

    public static function method(): string
    {
        return strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    }

    public static function path(): string
    {
        $path = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
        return '/' . ltrim(is_string($path) ? $path : '/', '/');
    }
}

final class Security
{
    public static function nowUtc(): string
    {
        return (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d H:i:s.u');
    }

    public static function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        $hex = bin2hex($bytes);
        return sprintf('%s-%s-%s-%s-%s', substr($hex, 0, 8), substr($hex, 8, 4), substr($hex, 12, 4), substr($hex, 16, 4), substr($hex, 20));
    }

    public static function callbackPath(mixed $value): string
    {
        if (!is_string($value) || $value === '' || $value[0] !== '/' || str_starts_with($value, '//')) {
            return '/admin';
        }
        $path = parse_url($value, PHP_URL_PATH);
        return is_string($path) && str_starts_with($path, '/') ? $path : '/admin';
    }

    public static function isoUtc(mixed $value): ?string
    {
        if (!is_string($value) || strlen($value) > 64) {
            return null;
        }
        try {
            return (new DateTimeImmutable($value))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.v\Z');
        } catch (Throwable) {
            return null;
        }
    }

    public static function normalizedEmail(mixed $value): ?string
    {
        if (!is_string($value) || strlen($value) > 320) {
            return null;
        }
        $email = strtolower(trim($value));
        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
    }

    /** @param array<string,mixed> $value */
    public static function canonicalJson(array $value): string
    {
        self::ksortRecursive($value);
        return json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }

    /** @param array<string,mixed> $value */
    private static function ksortRecursive(array &$value): void
    {
        foreach ($value as &$item) {
            if (is_array($item) && !array_is_list($item)) {
                self::ksortRecursive($item);
            }
        }
        unset($item);
        if (!array_is_list($value)) {
            ksort($value);
        }
    }
}
