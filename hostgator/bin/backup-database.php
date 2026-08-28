<?php
declare(strict_types=1);

use GLG\Hostgator\Config;
use GLG\Hostgator\Database;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$api = dirname(__DIR__) . '/api';
require_once $api . '/src/Support.php';
$options = getopt('', ['output::']);
$defaultDirectory = dirname(__DIR__) . '/backups';
$output = is_string($options['output'] ?? null)
    ? $options['output']
    : $defaultDirectory . '/hostgator-' . gmdate('Ymd-His') . '.sql.gz';

try {
    $config = Config::load($api . '/config.local.php');
    $pdo = (new Database($config))->pdo();
    $directory = dirname($output);
    if (!is_dir($directory) && !mkdir($directory, 0700, true)) throw new RuntimeException('Could not create backup directory.');
    $compressed = str_ends_with($output, '.gz');
    if ($compressed && !function_exists('gzopen')) throw new RuntimeException('PHP zlib support is required for .gz backups.');
    $reservation = fopen($output, 'x');
    if (!is_resource($reservation)) throw new RuntimeException('Backup output already exists or cannot be created.');
    fclose($reservation);
    chmod($output, 0600);
    $handle = $compressed ? gzopen($output, 'wb9') : fopen($output, 'wb');
    if (!is_resource($handle)) throw new RuntimeException('Could not create backup file.');
    $write = static function ($stream, string $data) use ($compressed): void {
        $compressed ? gzwrite($stream, $data) : fwrite($stream, $data);
    };
    $write($handle, "-- Guillermo Lopez Guitar data backup (UTC)\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n");
    $tables = ['schema_migrations', 'admins', 'settings', 'site_documents', 'media_assets', 'analytics_events', 'visitor_emails'];
    $existingTables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
    $existingLookup = array_fill_keys(array_map('strval', $existingTables), true);
    foreach ($tables as $table) {
        if (!isset($existingLookup[$table])) continue;
        $write($handle, "\nDELETE FROM `{$table}`;\n");
        $offset = 0;
        do {
            $rows = $pdo->query("SELECT * FROM `{$table}` LIMIT 500 OFFSET {$offset}")->fetchAll(PDO::FETCH_ASSOC);
            foreach ($rows as $row) {
                $columns = implode(', ', array_map(static fn(string $column): string => "`{$column}`", array_keys($row)));
                $values = implode(', ', array_map(static fn(mixed $value): string => $value === null ? 'NULL' : $pdo->quote((string) $value), array_values($row)));
                $write($handle, "INSERT INTO `{$table}` ({$columns}) VALUES ({$values});\n");
            }
            $offset += count($rows);
        } while (count($rows) === 500);
    }
    $write($handle, "SET FOREIGN_KEY_CHECKS=1;\n");
    $compressed ? gzclose($handle) : fclose($handle);
    fwrite(STDOUT, $output . "\n");
    exit(0);
} catch (Throwable $error) {
    if (isset($handle) && is_resource($handle)) {
        isset($compressed) && $compressed ? gzclose($handle) : fclose($handle);
    }
    if (isset($output) && is_string($output) && is_file($output) && (!isset($handle) || !is_resource($handle))) {
        unlink($output);
    }
    fwrite(STDERR, 'Backup failed: ' . $error->getMessage() . "\n");
    exit(1);
}
