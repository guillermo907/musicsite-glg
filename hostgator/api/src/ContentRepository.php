<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use PDO;

final class ContentRepository
{
    public function __construct(private readonly Database $database) {}

    /** @return array{content:array<string,mixed>,version:int,updatedAt:string} */
    public function get(): array
    {
        $statement = $this->database->pdo()->prepare(
            "SELECT document_json, version, updated_at FROM site_documents WHERE name = 'site-content' LIMIT 1",
        );
        $statement->execute();
        $row = $statement->fetch();
        if (!is_array($row)) {
            throw new HttpError(503, 'Site content has not been installed yet.');
        }
        return [
            'content' => $this->decodeObject((string) $row['document_json']),
            'version' => (int) $row['version'],
            'updatedAt' => $this->mysqlToIso((string) $row['updated_at']),
        ];
    }

    /**
     * Return only data used by public pages. Theme history can contain several
     * embedded wallpapers and made the first-load response multiple megabytes,
     * which caused intermittent timeouts and an incorrect fallback render.
     *
     * @return array{content:array<string,mixed>,version:int,updatedAt:string}
     */
    public function getPublic(): array
    {
        $saved = $this->get();
        unset($saved['content']['themeHistory']);
        return $saved;
    }

    /** @param array<string,mixed> $candidate @return array{content:array<string,mixed>,version:int,updatedAt:string} */
    public function saveContent(array $candidate): array
    {
        $this->assertSiteContent($candidate);
        return $this->database->transaction(function (PDO $pdo) use ($candidate): array {
            $current = $this->locked($pdo);
            $next = $candidate;
            // Content saves must never overwrite independent appearance/history changes.
            $next['theme'] = $current['content']['theme'] ?? ($candidate['theme'] ?? []);
            $next['themeHistory'] = $current['content']['themeHistory'] ?? [];
            $saved = $this->writeLocked($pdo, $next, $current['version']);
            $this->syncMediaUsage($pdo, $saved['content']);
            return $saved;
        });
    }

    /** @param array<string,mixed> $theme @return array{content:array<string,mixed>,version:int,updatedAt:string,theme:array<string,mixed>,themeHistory:list<array<string,mixed>>,unchanged:bool} */
    public function saveTheme(array $theme): array
    {
        $this->assertTheme($theme);
        return $this->database->transaction(function (PDO $pdo) use ($theme): array {
            $current = $this->locked($pdo);
            $content = $current['content'];
            $oldTheme = is_array($content['theme'] ?? null) ? $content['theme'] : [];
            $unchanged = hash_equals(hash('sha256', Security::canonicalJson($oldTheme)), hash('sha256', Security::canonicalJson($theme)));
            $history = $this->history($content['themeHistory'] ?? []);
            if (!$unchanged) {
                $history = $this->prependRevision($history, $oldTheme);
                $content['theme'] = $theme;
                $content['themeHistory'] = $history;
                $current = $this->writeLocked($pdo, $content, $current['version']);
            }
            return $current + [
                'theme' => $theme,
                'themeHistory' => $history,
                'unchanged' => $unchanged,
            ];
        });
    }

    /** @return array{content:array<string,mixed>,version:int,updatedAt:string,theme:array<string,mixed>,themeHistory:list<array<string,mixed>>} */
    public function restoreTheme(string $revisionId): array
    {
        if ($revisionId === '' || strlen($revisionId) > 160) {
            throw new HttpError(400, 'Choose a valid theme revision to restore.');
        }
        return $this->database->transaction(function (PDO $pdo) use ($revisionId): array {
            $current = $this->locked($pdo);
            $content = $current['content'];
            $oldTheme = is_array($content['theme'] ?? null) ? $content['theme'] : [];
            $history = $this->history($content['themeHistory'] ?? []);
            $match = null;
            $remaining = [];
            foreach ($history as $revision) {
                if (($revision['id'] ?? '') === $revisionId) {
                    $match = $revision;
                } else {
                    $remaining[] = $revision;
                }
            }
            if (!is_array($match) || !is_array($match['theme'] ?? null)) {
                throw new HttpError(404, 'That theme revision is no longer available.');
            }
            $theme = $match['theme'];
            $history = $this->prependRevision($remaining, $oldTheme, $theme);
            $content['theme'] = $theme;
            $content['themeHistory'] = $history;
            $saved = $this->writeLocked($pdo, $content, $current['version']);
            return $saved + ['theme' => $theme, 'themeHistory' => $history];
        });
    }

    /** @return array{content:array<string,mixed>,version:int,updatedAt:string,theme:array<string,mixed>,themeHistory:list<array<string,mixed>>,unchanged:bool} */
    public function restoreStockTheme(): array
    {
        return $this->database->transaction(function (PDO $pdo): array {
            $stockStatement = $pdo->prepare("SELECT setting_json FROM settings WHERE setting_key = 'stock_theme' LIMIT 1");
            $stockStatement->execute();
            $row = $stockStatement->fetch();
            if (!is_array($row)) {
                throw new HttpError(503, 'The stock theme was not installed.');
            }
            $stock = $this->decodeObject((string) $row['setting_json']);
            $current = $this->locked($pdo);
            $content = $current['content'];
            $oldTheme = is_array($content['theme'] ?? null) ? $content['theme'] : [];
            $unchanged = Security::canonicalJson($oldTheme) === Security::canonicalJson($stock);
            $history = $this->history($content['themeHistory'] ?? []);
            if (!$unchanged) {
                $history = $this->prependRevision($history, $oldTheme, $stock);
                $content['theme'] = $stock;
                $content['themeHistory'] = $history;
                $current = $this->writeLocked($pdo, $content, $current['version']);
            }
            return $current + ['theme' => $stock, 'themeHistory' => $history, 'unchanged' => $unchanged];
        });
    }

    /** @return array{content:array<string,mixed>,version:int,updatedAt:string} */
    public function setAnalyticsEnabled(bool $enabled): array
    {
        return $this->database->transaction(function (PDO $pdo) use ($enabled): array {
            $current = $this->locked($pdo);
            $content = $current['content'];
            $analytics = is_array($content['analytics'] ?? null) ? $content['analytics'] : [];
            $analytics['trackingEnabled'] = $enabled;
            $content['analytics'] = $analytics;
            return $this->writeLocked($pdo, $content, $current['version']);
        });
    }

    public function analyticsEnabled(): bool
    {
        $content = $this->get()['content'];
        return (bool) (($content['analytics']['trackingEnabled'] ?? true));
    }

    /** @param array<string,mixed> $video */
    public function appendVideo(array $video): void
    {
        $this->database->transaction(function (PDO $pdo) use ($video): void {
            $current = $this->locked($pdo);
            $content = $current['content'];
            $videos = is_array($content['videos'] ?? null) ? $content['videos'] : [];
            $videos[] = $video + ['eyebrow' => 'Live performance'];
            $content['videos'] = $videos;
            $locales = is_array($content['locales'] ?? null) ? $content['locales'] : [];
            $spanish = is_array($locales['es'] ?? null) ? $locales['es'] : [];
            $spanishVideos = is_array($spanish['videos'] ?? null) ? $spanish['videos'] : [];
            $spanishVideos[] = $video + ['eyebrow' => 'Presentación en vivo'];
            $spanish['videos'] = $spanishVideos;
            $locales['es'] = $spanish;
            $content['locales'] = $locales;
            $this->writeLocked($pdo, $content, $current['version']);
            $this->syncMediaUsage($pdo, $content);
        });
    }

    /** @param list<string> $videoIds @param list<string>|null $photoUrls */
    public function saveMediaOrder(array $videoIds, ?array $photoUrls): array
    {
        return $this->database->transaction(function (PDO $pdo) use ($videoIds, $photoUrls): array {
            $current = $this->locked($pdo);
            $content = $current['content'];
            if ($videoIds !== []) {
                $content['videos'] = $this->reorderObjects($content['videos'] ?? [], $videoIds, 'id');
                if (is_array($content['locales']['es'] ?? null)) {
                    $content['locales']['es']['videos'] = $this->reorderObjects($content['locales']['es']['videos'] ?? [], $videoIds, 'id');
                }
            }
            if ($photoUrls !== null) {
                $content['gallery'] = $this->selectPhotos($pdo, $content['gallery'] ?? [], $photoUrls);
                if (is_array($content['locales']['es'] ?? null)) {
                    $content['locales']['es']['gallery'] = $this->selectPhotos($pdo, $content['locales']['es']['gallery'] ?? [], $photoUrls);
                }
            }
            $saved = $this->writeLocked($pdo, $content, $current['version']);
            $this->syncMediaUsage($pdo, $content);
            return $saved;
        });
    }

    /** @return array{content:array<string,mixed>,version:int,updatedAt:string} */
    private function locked(PDO $pdo): array
    {
        $statement = $pdo->prepare("SELECT document_json, version, updated_at FROM site_documents WHERE name = 'site-content' FOR UPDATE");
        $statement->execute();
        $row = $statement->fetch();
        if (!is_array($row)) {
            throw new HttpError(503, 'Site content has not been installed yet.');
        }
        return [
            'content' => $this->decodeObject((string) $row['document_json']),
            'version' => (int) $row['version'],
            'updatedAt' => $this->mysqlToIso((string) $row['updated_at']),
        ];
    }

    /** @param array<string,mixed> $content @return array{content:array<string,mixed>,version:int,updatedAt:string} */
    private function writeLocked(PDO $pdo, array $content, int $version): array
    {
        $this->assertSiteContent($content);
        $nextVersion = $version + 1;
        $statement = $pdo->prepare(
            "UPDATE site_documents SET document_json = :document, version = :next_version, updated_at = UTC_TIMESTAMP(6) WHERE name = 'site-content' AND version = :current_version",
        );
        $statement->execute([
            'document' => json_encode($content, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'next_version' => $nextVersion,
            'current_version' => $version,
        ]);
        if ($statement->rowCount() !== 1) {
            throw new HttpError(409, 'Site content changed in another session. Reload and try again.');
        }
        return ['content' => $content, 'version' => $nextVersion, 'updatedAt' => gmdate('Y-m-d\TH:i:s\Z')];
    }

    /** @param array<string,mixed> $content */
    private function assertSiteContent(array $content): void
    {
        foreach (['theme', 'analytics', 'videos', 'gallery', 'eventsPage', 'seo', 'socialLinks'] as $key) {
            if (!array_key_exists($key, $content)) {
                throw new HttpError(422, "Site content is missing {$key}.");
            }
        }
        $encoded = json_encode($content, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        if (strlen($encoded) > 8 * 1024 * 1024) {
            throw new HttpError(413, 'Site content is larger than the 8 MB limit.');
        }
    }

    /** @param array<string,mixed> $theme */
    private function assertTheme(array $theme): void
    {
        foreach (['accent', 'accentAlt', 'background', 'backgroundImage', 'contrast', 'light', 'surface', 'decorativeShapes', 'favicon'] as $key) {
            if (!array_key_exists($key, $theme)) {
                throw new HttpError(422, "Theme is missing {$key}.");
            }
        }
        $favicon = $theme['favicon'];
        if (!is_array($favicon)) {
            throw new HttpError(422, 'Theme favicon must be an object.');
        }
        $allowed = [
            'shape' => ['circle', 'rounded-square', 'square', 'guitar-pick'],
            'figure' => ['classic-strings', 'soundhole', 'fretboard', 'bridge-strings'],
            'colorScheme' => ['theme-field', 'accent-hero', 'alternate-hero', 'dual-halo'],
            'fontStyle' => ['modern', 'stock', 'editorial', 'compact'],
        ];
        foreach ($allowed as $key => $values) {
            if (!is_string($favicon[$key] ?? null) || !in_array($favicon[$key], $values, true)) {
                throw new HttpError(422, "Theme favicon has an invalid {$key}.");
            }
        }
        if (!is_bool($favicon['showLetters'] ?? null)) {
            throw new HttpError(422, 'Theme favicon has an invalid showLetters.');
        }
        if (strlen(Security::canonicalJson($theme)) > 8 * 1024 * 1024) {
            throw new HttpError(413, 'Theme data is too large.');
        }
    }

    /** @return array<string,mixed> */
    private function decodeObject(string $json): array
    {
        $value = json_decode($json, true, 128, JSON_THROW_ON_ERROR);
        if (!is_array($value)) {
            throw new HttpError(500, 'Stored site data is invalid.');
        }
        return $value;
    }

    /** @return list<array<string,mixed>> */
    private function history(mixed $value): array
    {
        if (!is_array($value)) return [];
        $result = [];
        foreach ($value as $item) {
            if (is_array($item) && is_string($item['id'] ?? null) && is_array($item['theme'] ?? null)) {
                $result[] = $item;
            }
            if (count($result) === 3) break;
        }
        return $result;
    }

    /** @param list<array<string,mixed>> $history @param array<string,mixed> $theme @param array<string,mixed>|null $exclude @return list<array<string,mixed>> */
    private function prependRevision(array $history, array $theme, ?array $exclude = null): array
    {
        $fingerprint = hash('sha256', Security::canonicalJson($theme));
        $excluded = $exclude === null ? '' : hash('sha256', Security::canonicalJson($exclude));
        $filtered = array_values(array_filter($history, static function (array $item) use ($fingerprint, $excluded): bool {
            $itemTheme = is_array($item['theme'] ?? null) ? $item['theme'] : [];
            $hash = hash('sha256', Security::canonicalJson($itemTheme));
            return $hash !== $fingerprint && $hash !== $excluded;
        }));
        $savedAt = gmdate('Y-m-d\TH:i:s.v\Z');
        array_unshift($filtered, [
            'id' => 'theme-' . gmdate('YmdHis') . '-' . substr($fingerprint, 0, 10),
            'savedAt' => $savedAt,
            'theme' => $theme,
        ]);
        return array_slice($filtered, 0, 3);
    }

    /** @param mixed $objects @param list<string> $keys @return list<array<string,mixed>> */
    private function reorderObjects(mixed $objects, array $keys, string $field, bool $selectedOnly = false): array
    {
        if (!is_array($objects)) return [];
        $byKey = [];
        foreach ($objects as $object) {
            if (is_array($object) && is_string($object[$field] ?? null)) {
                $byKey[$object[$field]] = $object;
            }
        }
        $ordered = [];
        foreach (array_values(array_unique($keys)) as $key) {
            if (isset($byKey[$key])) {
                $ordered[] = $byKey[$key];
                unset($byKey[$key]);
            }
        }
        return $selectedOnly ? $ordered : array_merge($ordered, array_values($byKey));
    }

    /** @param mixed $objects @param list<string> $urls @return list<array<string,mixed>> */
    private function selectPhotos(PDO $pdo, mixed $objects, array $urls): array
    {
        $existing = [];
        if (is_array($objects)) {
            foreach ($objects as $object) {
                if (is_array($object) && is_string($object['image'] ?? null)) {
                    $existing[$object['image']] = $object;
                }
            }
        }
        $lookup = $pdo->prepare("SELECT title FROM media_assets WHERE kind = 'image' AND url = :url LIMIT 1");
        $selected = [];
        foreach ($urls as $url) {
            if (isset($existing[$url])) {
                $selected[] = $existing[$url];
                continue;
            }
            $lookup->execute(['url' => $url]);
            $title = $lookup->fetchColumn();
            if (is_string($title)) {
                $selected[] = ['title' => $title, 'description' => '', 'image' => $url, 'alt' => $title];
            }
        }
        return $selected;
    }

    /** @param array<string,mixed> $content */
    private function syncMediaUsage(PDO $pdo, array $content): void
    {
        $pdo->exec("UPDATE media_assets SET active_on_homepage = 0, display_order = NULL, references_json = '[]'");
        $statement = $pdo->prepare('UPDATE media_assets SET active_on_homepage = :active, display_order = :position, references_json = :references WHERE url = :url');
        $usage = [];
        $addUsage = static function (mixed $url, string $reference, bool $active, int $position) use (&$usage): void {
            if (!is_string($url) || $url === '') return;
            if (!isset($usage[$url])) {
                $usage[$url] = ['active' => $active, 'position' => $position, 'references' => []];
            }
            $usage[$url]['active'] = $usage[$url]['active'] || $active;
            $usage[$url]['position'] = min($usage[$url]['position'], $position);
            $usage[$url]['references'][$reference] = true;
        };
        foreach (($content['gallery'] ?? []) as $position => $photo) {
            if (!is_array($photo) || !is_string($photo['image'] ?? null)) continue;
            $addUsage($photo['image'], 'Homepage gallery', true, (int) $position);
        }
        foreach (($content['videos'] ?? []) as $position => $video) {
            if (!is_array($video) || !is_string($video['url'] ?? null)) continue;
            $addUsage($video['url'], 'Homepage', true, (int) $position);
            $addUsage($video['url'], 'Selected performances', true, (int) $position);
        }
        $events = is_array($content['eventsPage'] ?? null) ? $content['eventsPage'] : [];
        foreach (($events['heroImages'] ?? []) as $position => $url) {
            $addUsage($url, 'Events hero', false, (int) $position);
        }
        foreach (($events['formats'] ?? []) as $position => $format) {
            if (!is_array($format)) continue;
            $addUsage($format['image'] ?? null, 'Events formats', false, (int) $position);
        }
        foreach (($events['journal'] ?? []) as $scenePosition => $scene) {
            if (!is_array($scene)) continue;
            foreach (($scene['images'] ?? []) as $imagePosition => $url) {
                $addUsage($url, 'Events photo journal', false, ((int) $scenePosition * 100) + (int) $imagePosition);
            }
        }
        foreach ($usage as $url => $metadata) {
            $statement->execute([
                'active' => $metadata['active'] ? 1 : 0,
                'position' => $metadata['position'],
                'references' => json_encode(array_keys($metadata['references']), JSON_THROW_ON_ERROR),
                'url' => $url,
            ]);
        }
    }

    private function mysqlToIso(string $value): string
    {
        return str_replace(' ', 'T', substr($value, 0, 23)) . 'Z';
    }
}
