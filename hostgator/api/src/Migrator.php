<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use PDO;
use RuntimeException;

final class Migrator
{
    public function __construct(
        private readonly PDO $pdo,
        private readonly string $directory,
    ) {}

    /** @return list<string> */
    public function apply(): array
    {
        $this->pdo->exec(
            'CREATE TABLE IF NOT EXISTS schema_migrations ('
            . 'version VARCHAR(120) NOT NULL PRIMARY KEY, checksum CHAR(64) NOT NULL, '
            . 'applied_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)'
            . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
        );
        $files = glob(rtrim($this->directory, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . '*.sql') ?: [];
        sort($files, SORT_STRING);
        $applied = [];
        foreach ($files as $file) {
            $version = basename($file);
            $sql = file_get_contents($file);
            if (!is_string($sql) || trim($sql) === '') throw new RuntimeException("Migration {$version} is empty.");
            $checksum = hash('sha256', $sql);
            $statement = $this->pdo->prepare('SELECT checksum FROM schema_migrations WHERE version = :version LIMIT 1');
            $statement->execute(['version' => $version]);
            $existing = $statement->fetchColumn();
            if (is_string($existing)) {
                if (!hash_equals($existing, $checksum)) {
                    throw new RuntimeException("Applied migration {$version} has changed; restore the committed file.");
                }
                continue;
            }
            $this->pdo->exec($sql);
            $insert = $this->pdo->prepare('INSERT INTO schema_migrations (version, checksum) VALUES (:version, :checksum)');
            $insert->execute(['version' => $version, 'checksum' => $checksum]);
            $applied[] = $version;
        }
        return $applied;
    }
}
