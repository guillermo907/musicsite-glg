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

$options = getopt('', ['content::']);
$packagedSeed = dirname(__DIR__) . '/private/data/site-content.json';
$repositorySeed = dirname(__DIR__, 2) . '/data/site-content.json';
$defaultSeed = is_file($packagedSeed) ? $packagedSeed : $repositorySeed;
$contentPath = is_string($options['content'] ?? null) ? $options['content'] : $defaultSeed;

try {
    $config = Config::load($api . '/config.local.php');
    $database = new Database($config);
    (new Migrator($database->pdo(), $api . '/migrations'))->apply();
    $raw = file_get_contents($contentPath);
    if (!is_string($raw)) throw new RuntimeException("Could not read seed content at {$contentPath}.");
    $content = json_decode($raw, true, 128, JSON_THROW_ON_ERROR);
    if (!is_array($content) || !is_array($content['theme'] ?? null)) {
        throw new RuntimeException('Seed content is missing its theme.');
    }
    $pdo = $database->pdo();
    $statement = $pdo->prepare(
        "INSERT IGNORE INTO site_documents (name, document_json, version) VALUES ('site-content', :document, 1)",
    );
    $statement->execute(['document' => json_encode($content, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
    $stock = $pdo->prepare("INSERT IGNORE INTO settings (setting_key, setting_json) VALUES ('stock_theme', :theme)");
    $stock->execute(['theme' => json_encode($content['theme'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
    $admin = $pdo->prepare('INSERT IGNORE INTO admins (email, display_name, active) VALUES (:email, :name, 1)');
    foreach ($config->strings('admin_emails') as $email) {
        $admin->execute(['email' => $email, 'name' => 'Configured administrator']);
    }
    fwrite(STDOUT, "HostGator database installed. Existing content was preserved.\n");
    exit(0);
} catch (Throwable $error) {
    fwrite(STDERR, 'Installation failed: ' . $error->getMessage() . "\n");
    exit(1);
}
