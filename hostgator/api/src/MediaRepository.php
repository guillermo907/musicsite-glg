<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use PDO;
use Throwable;

final class MediaRepository
{
    private const IMAGE_TYPES = [
        'image/jpeg' => ['extensions' => ['jpg', 'jpeg'], 'canonical' => 'jpg', 'signature' => 'jpeg'],
        'image/png' => ['extensions' => ['png'], 'canonical' => 'png', 'signature' => 'png'],
        'image/webp' => ['extensions' => ['webp'], 'canonical' => 'webp', 'signature' => 'webp'],
        'image/avif' => ['extensions' => ['avif'], 'canonical' => 'avif', 'signature' => 'avif'],
    ];
    private const VIDEO_TYPES = [
        'video/mp4' => ['extensions' => ['mp4'], 'canonical' => 'mp4', 'signature' => 'mp4'],
    ];

    public function __construct(
        private readonly Config $config,
        private readonly Database $database,
        private readonly ContentRepository $content,
    ) {}

    /** @return list<array<string,mixed>> */
    public function list(): array
    {
        $statement = $this->database->pdo()->query(
            'SELECT id, kind, url, pathname, filename, original_name, content_type, size_bytes, title, uploaded_at, active_on_homepage, display_order, references_json '
            . 'FROM media_assets ORDER BY active_on_homepage DESC, display_order IS NULL, display_order, uploaded_at, id',
        );
        return array_map(fn(array $row): array => $this->mapAsset($row), $statement->fetchAll());
    }

    /** @param array<string,mixed> $file @return array<string,mixed> */
    public function upload(array $file, mixed $requestedTitle): array
    {
        $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($error !== UPLOAD_ERR_OK) {
            throw new HttpError($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE ? 413 : 400, 'The media upload was incomplete.');
        }
        $temporary = is_string($file['tmp_name'] ?? null) ? $file['tmp_name'] : '';
        $originalName = is_string($file['name'] ?? null) ? trim($file['name']) : '';
        $size = (int) ($file['size'] ?? 0);
        if ($temporary === '' || $originalName === '' || $size <= 0 || !is_uploaded_file($temporary)) {
            throw new HttpError(400, 'Choose one non-empty media file.');
        }
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $contentType = strtolower((string) $finfo->file($temporary));
        $definition = self::IMAGE_TYPES[$contentType] ?? self::VIDEO_TYPES[$contentType] ?? null;
        if (!is_array($definition)) {
            throw new HttpError(415, 'Unsupported file type. Upload JPG, PNG, WebP, AVIF, or MP4 media.');
        }
        $kind = isset(self::IMAGE_TYPES[$contentType]) ? 'image' : 'video';
        $limit = $kind === 'image' ? $this->config->int('max_image_bytes') : $this->config->int('max_video_bytes');
        if ($size > $limit) {
            throw new HttpError(413, ($kind === 'image' ? 'Images' : 'Videos') . ' must be ' . intdiv($limit, 1024 * 1024) . ' MB or smaller.');
        }
        $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
        if (!in_array($extension, $definition['extensions'], true)) {
            throw new HttpError(400, "The .{$extension} extension does not match {$contentType}.");
        }
        $handle = fopen($temporary, 'rb');
        $signature = is_resource($handle) ? fread($handle, 32) : false;
        if (is_resource($handle)) fclose($handle);
        if (!is_string($signature) || !$this->signatureMatches((string) $definition['signature'], $signature)) {
            throw new HttpError(400, 'The file contents do not match its declared media type.');
        }

        $id = Security::uuid();
        $safeStem = $this->safeStem($originalName);
        $filename = $id . '-' . $safeStem . '.' . $definition['canonical'];
        $date = gmdate('Y-m-d');
        $relative = "{$kind}s/{$date}/{$filename}";
        $root = rtrim($this->config->string('upload_directory'), DIRECTORY_SEPARATOR);
        if ($root === '') throw new HttpError(503, 'The upload directory is not configured.');
        $directory = $root . DIRECTORY_SEPARATOR . $kind . 's' . DIRECTORY_SEPARATOR . $date;
        if ((!is_dir($directory) && !mkdir($directory, 0750, true)) || !is_writable($directory)) {
            throw new HttpError(503, 'The media upload directory is not writable.');
        }
        $destination = $directory . DIRECTORY_SEPARATOR . $filename;
        if (file_exists($destination) || !move_uploaded_file($temporary, $destination)) {
            throw new HttpError(500, 'Media could not be stored. Please try again.');
        }
        chmod($destination, 0640);
        $baseUrl = rtrim($this->config->string('upload_public_base_url'), '/');
        $url = $baseUrl . '/' . str_replace(DIRECTORY_SEPARATOR, '/', $relative);
        $title = $this->title($requestedTitle, $originalName);
        $inserted = false;
        try {
            $this->insert([
                'id' => $id,
                'kind' => $kind,
                'url' => $url,
                'pathname' => 'uploads/' . str_replace(DIRECTORY_SEPARATOR, '/', $relative),
                'filename' => $filename,
                'originalName' => substr($originalName, 0, 255),
                'contentType' => $contentType,
                'size' => $size,
                'title' => $title,
                'uploadedAt' => gmdate('Y-m-d\TH:i:s\Z'),
                'activeOnHomepage' => false,
                'displayOrder' => null,
                'references' => [],
            ]);
            $inserted = true;
            if ($kind === 'video') {
                $this->content->appendVideo([
                    'id' => 'upload-' . $id,
                    'sourceType' => 'mp4',
                    'eyebrow' => 'Live performance',
                    'duration' => '',
                    'title' => $title,
                    'description' => '',
                    'url' => $url,
                    'poster' => '',
                    'contextLabel' => '',
                    'contextUrl' => '',
                    'contextLinks' => [],
                ]);
            }
            return $this->find($id);
        } catch (Throwable $error) {
            if ($inserted) {
                try {
                    $this->database->pdo()->prepare('DELETE FROM media_assets WHERE id = :id')->execute(['id' => $id]);
                } catch (Throwable $cleanupError) {
                    error_log('[media cleanup] ' . $cleanupError->getMessage());
                }
            }
            @unlink($destination);
            throw $error;
        }
    }

    /** @return array{media:array<string,mixed>,video:array<string,mixed>} */
    public function addYoutube(mixed $urlValue, mixed $titleValue): array
    {
        if (!is_string($urlValue) || strlen($urlValue) > 2048) {
            throw new HttpError(400, 'Enter a valid YouTube URL.');
        }
        $videoId = $this->youtubeId($urlValue);
        if ($videoId === null) {
            throw new HttpError(400, 'Enter a valid youtube.com or youtu.be video URL.');
        }
        $canonicalUrl = 'https://www.youtube.com/watch?v=' . $videoId;
        $pathname = 'youtube/' . $videoId;
        $existing = $this->database->pdo()->prepare('SELECT id FROM media_assets WHERE pathname = :pathname LIMIT 1');
        $existing->execute(['pathname' => $pathname]);
        $existingId = $existing->fetchColumn();
        if (is_string($existingId)) {
            $id = $existingId;
            $storedAsset = $this->find($id);
            $title = (string) $storedAsset['title'];
        } else {
            $id = Security::uuid();
            $title = $this->title($titleValue, 'YouTube performance');
            $this->insert([
                'id' => $id,
                'kind' => 'video',
                'url' => $canonicalUrl,
                'pathname' => $pathname,
                'filename' => $videoId,
                'originalName' => $canonicalUrl,
                'contentType' => 'text/youtube',
                'size' => 0,
                'title' => $title,
                'uploadedAt' => gmdate('Y-m-d\TH:i:s\Z'),
                'activeOnHomepage' => true,
                'displayOrder' => null,
                'references' => ['Homepage', 'Selected performances'],
            ]);
        }
        $video = [
            'id' => 'youtube-' . $id,
            'sourceType' => 'youtube',
            'eyebrow' => 'Live performance',
            'duration' => '',
            'title' => $title,
            'description' => '',
            'url' => $canonicalUrl,
            'poster' => 'https://i.ytimg.com/vi/' . $videoId . '/hqdefault.jpg',
            'contextLabel' => 'YouTube',
            'contextUrl' => $canonicalUrl,
            'contextLinks' => [['label' => 'YouTube', 'url' => $canonicalUrl]],
        ];
        $this->content->appendVideo($video);
        return ['media' => $this->find($id), 'video' => $video];
    }

    /** @return array<string,mixed> */
    public function finalizeLocal(mixed $idValue, mixed $pathnameValue): array
    {
        if (is_string($idValue) && preg_match('/^[a-f0-9-]{36}$/i', $idValue)) {
            return $this->find($idValue);
        }
        if (is_string($pathnameValue) && str_starts_with($pathnameValue, 'uploads/')) {
            $statement = $this->database->pdo()->prepare('SELECT id FROM media_assets WHERE pathname = :pathname LIMIT 1');
            $statement->execute(['pathname' => $pathnameValue]);
            $id = $statement->fetchColumn();
            if (is_string($id)) return $this->find($id);
        }
        throw new HttpError(400, 'Local media metadata was not found. Upload the file through the media endpoint.');
    }

    /** @param array<string,mixed> $asset */
    private function insert(array $asset): void
    {
        $statement = $this->database->pdo()->prepare(
            'INSERT INTO media_assets (id, kind, url, pathname, filename, original_name, content_type, size_bytes, title, uploaded_at, active_on_homepage, display_order, references_json) '
            . 'VALUES (:id, :kind, :url, :pathname, :filename, :original_name, :content_type, :size_bytes, :title, UTC_TIMESTAMP(6), :active, :position, :references)',
        );
        $statement->execute([
            'id' => $asset['id'],
            'kind' => $asset['kind'],
            'url' => $asset['url'],
            'pathname' => $asset['pathname'],
            'filename' => $asset['filename'],
            'original_name' => $asset['originalName'],
            'content_type' => $asset['contentType'],
            'size_bytes' => $asset['size'],
            'title' => $asset['title'],
            'active' => !empty($asset['activeOnHomepage']) ? 1 : 0,
            'position' => $asset['displayOrder'] ?? null,
            'references' => json_encode($asset['references'] ?? [], JSON_THROW_ON_ERROR),
        ]);
    }

    /** @return array<string,mixed> */
    private function find(string $id): array
    {
        $statement = $this->database->pdo()->prepare(
            'SELECT id, kind, url, pathname, filename, original_name, content_type, size_bytes, title, uploaded_at, active_on_homepage, display_order, references_json FROM media_assets WHERE id = :id LIMIT 1',
        );
        $statement->execute(['id' => $id]);
        $row = $statement->fetch();
        if (!is_array($row)) throw new HttpError(404, 'Media was not found.');
        return $this->mapAsset($row);
    }

    /** @param array<string,mixed> $row @return array<string,mixed> */
    private function mapAsset(array $row): array
    {
        $references = json_decode((string) ($row['references_json'] ?? '[]'), true);
        return [
            'id' => (string) $row['id'],
            'kind' => (string) $row['kind'],
            'url' => (string) $row['url'],
            'pathname' => (string) $row['pathname'],
            'filename' => (string) $row['filename'],
            'originalName' => (string) $row['original_name'],
            'contentType' => (string) $row['content_type'],
            'size' => (int) $row['size_bytes'],
            'title' => (string) $row['title'],
            'uploadedAt' => str_replace(' ', 'T', substr((string) $row['uploaded_at'], 0, 23)) . 'Z',
            'activeOnHomepage' => (bool) $row['active_on_homepage'],
            'displayOrder' => $row['display_order'] === null ? null : (int) $row['display_order'],
            'references' => is_array($references) ? array_values($references) : [],
        ];
    }

    private function safeStem(string $filename): string
    {
        $stem = pathinfo($filename, PATHINFO_FILENAME);
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $stem);
        $safe = strtolower(is_string($ascii) ? $ascii : $stem);
        $safe = preg_replace('/[^a-z0-9]+/', '-', $safe) ?? '';
        return substr(trim($safe, '-'), 0, 64) ?: 'media';
    }

    private function title(mixed $requested, string $filename): string
    {
        $value = is_string($requested) ? trim(preg_replace('/\s+/', ' ', $requested) ?? '') : '';
        if ($value === '') {
            $value = trim(preg_replace('/[-_]+/', ' ', pathinfo($filename, PATHINFO_FILENAME)) ?? '');
        }
        $value = $value !== '' ? $value : 'Uploaded media';
        return function_exists('mb_substr') ? mb_substr($value, 0, 120) : substr($value, 0, 120);
    }

    private function signatureMatches(string $kind, string $bytes): bool
    {
        return match ($kind) {
            'jpeg' => strlen($bytes) >= 3 && substr($bytes, 0, 3) === "\xFF\xD8\xFF",
            'png' => strlen($bytes) >= 8 && substr($bytes, 0, 8) === "\x89PNG\x0D\x0A\x1A\x0A",
            'webp' => strlen($bytes) >= 12 && substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP',
            'avif' => strlen($bytes) >= 12 && substr($bytes, 4, 4) === 'ftyp' && in_array(substr($bytes, 8, 4), ['avif', 'avis'], true),
            'mp4' => strlen($bytes) >= 12 && substr($bytes, 4, 4) === 'ftyp',
            default => false,
        };
    }

    private function youtubeId(string $url): ?string
    {
        $parts = parse_url(trim($url));
        if (!is_array($parts) || strtolower((string) ($parts['scheme'] ?? '')) !== 'https') return null;
        $host = strtolower((string) ($parts['host'] ?? ''));
        $host = preg_replace('/^www\./', '', $host) ?? $host;
        $candidate = '';
        if ($host === 'youtu.be') {
            $candidate = trim((string) ($parts['path'] ?? ''), '/');
        } elseif (in_array($host, ['youtube.com', 'm.youtube.com'], true)) {
            parse_str((string) ($parts['query'] ?? ''), $query);
            $candidate = is_string($query['v'] ?? null) ? $query['v'] : '';
            if ($candidate === '' && preg_match('#^/(?:embed|shorts)/([A-Za-z0-9_-]{11})#', (string) ($parts['path'] ?? ''), $match)) {
                $candidate = $match[1];
            }
        }
        return preg_match('/^[A-Za-z0-9_-]{11}$/', $candidate) ? $candidate : null;
    }
}
