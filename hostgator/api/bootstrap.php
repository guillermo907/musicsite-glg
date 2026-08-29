<?php
declare(strict_types=1);

use GLG\Hostgator\Application;
use GLG\Hostgator\Config;
use GLG\Hostgator\Database;

require_once __DIR__ . '/src/Support.php';
require_once __DIR__ . '/src/ContentRepository.php';
require_once __DIR__ . '/src/ThemeStylesheet.php';
require_once __DIR__ . '/src/AuthService.php';
require_once __DIR__ . '/src/MediaRepository.php';
require_once __DIR__ . '/src/AnalyticsRepository.php';
require_once __DIR__ . '/src/Application.php';

$config = Config::load(__DIR__ . '/config.local.php');
$database = new Database($config);

return new Application($config, $database);
