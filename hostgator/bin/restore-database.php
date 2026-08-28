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
$options = getopt('', ['input:']);
$input = is_string($options['input'] ?? null) ? realpath($options['input']) : false;

try {
    if (!is_string($input) || !is_file($input) || !is_readable($input)) {
        throw new RuntimeException('Use --input with a readable .sql or .sql.gz backup.');
    }
    $compressed = str_ends_with($input, '.gz');
    if ($compressed && !function_exists('gzopen')) throw new RuntimeException('PHP zlib support is required to restore .gz backups.');
    $handle = $compressed ? gzopen($input, 'rb') : fopen($input, 'rb');
    if (!is_resource($handle)) throw new RuntimeException('Could not open backup.');
    $read = static fn($stream): string|false => $compressed ? gzgets($stream) : fgets($stream);
    $firstLine = $read($handle);
    if (!is_string($firstLine) || !str_starts_with($firstLine, '-- Guillermo Lopez Guitar data backup')) {
        throw new RuntimeException('The input is not a Guillermo Lopez Guitar backup.');
    }
    $config = Config::load($api . '/config.local.php');
    $pdo = (new Database($config))->pdo();
    $pdo->beginTransaction();
    try {
        while (($line = $read($handle)) !== false) {
            $statement = trim($line);
            if ($statement === '' || str_starts_with($statement, '--')) continue;
            if (!str_ends_with($statement, ';')) throw new RuntimeException('Backup contains an incomplete SQL statement.');
            $pdo->exec($statement);
        }
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }
    $compressed ? gzclose($handle) : fclose($handle);
    fwrite(STDOUT, "Database restored from {$input}.\n");
    exit(0);
} catch (Throwable $error) {
    if (isset($handle) && is_resource($handle)) {
        isset($compressed) && $compressed ? gzclose($handle) : fclose($handle);
    }
    fwrite(STDERR, 'Restore failed: ' . $error->getMessage() . "\n");
    exit(1);
}
