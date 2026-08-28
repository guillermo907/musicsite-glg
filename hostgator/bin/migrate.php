<?php
declare(strict_types=1);

use GLG\Hostgator\Config;
use GLG\Hostgator\Database;
use GLG\Hostgator\Migrator;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$api = dirname(__DIR__) . '/api';
require_once $api . '/src/Support.php';
require_once $api . '/src/Migrator.php';

try {
    $config = Config::load($api . '/config.local.php');
    $database = new Database($config);
    $migrator = new Migrator($database->pdo(), $api . '/migrations');
    $applied = $migrator->apply();
    fwrite(STDOUT, $applied === [] ? "Database is already current.\n" : 'Applied: ' . implode(', ', $applied) . "\n");
    exit(0);
} catch (Throwable $error) {
    fwrite(STDERR, 'Migration failed: ' . $error->getMessage() . "\n");
    exit(1);
}
