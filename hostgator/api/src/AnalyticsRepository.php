<?php
declare(strict_types=1);

namespace GLG\Hostgator;

use DateInterval;
use DateTimeImmutable;
use DateTimeZone;
use PDO;
use Throwable;

final class AnalyticsRepository
{
    private const PAGES = ['home', 'events', 'gallery', 'services'];
    private const TYPES = ['pageView', 'videoPlay', 'sectionView', 'timeSpent'];
    private const SECTIONS = ['hero', 'services', 'gallery', 'events', 'bio', 'contact'];

    public function __construct(
        private readonly Database $database,
        private readonly ContentRepository $content,
    ) {}

    /** @param mixed $eventsValue @return array{ok:bool,count:int,disabled?:bool} */
    public function track(mixed $eventsValue): array
    {
        if (!$this->content->analyticsEnabled()) {
            return ['ok' => true, 'count' => 0, 'disabled' => true];
        }
        if (!is_array($eventsValue) || !array_is_list($eventsValue)) {
            throw new HttpError(400, 'Invalid events format');
        }
        if (count($eventsValue) > 100) {
            throw new HttpError(400, 'A maximum of 100 events can be submitted at once');
        }
        $events = [];
        foreach ($eventsValue as $candidate) {
            $event = $this->parseEvent($candidate);
            if ($event !== null) $events[] = $event;
        }
        if ($events === []) return ['ok' => true, 'count' => 0];

        $this->database->transaction(function (PDO $pdo) use ($events): void {
            $insert = $pdo->prepare(
                'INSERT INTO analytics_events (visitor_id, occurred_at, page, event_type, video_id, section_name, duration_seconds, email) '
                . 'VALUES (:visitor_id, :occurred_at, :page, :event_type, :video_id, :section_name, :duration_seconds, :email)',
            );
            $emailStatement = $pdo->prepare(
                'INSERT INTO visitor_emails (visitor_id, email, first_seen_at, last_seen_at) VALUES (:visitor_id, :email, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6)) '
                . 'ON DUPLICATE KEY UPDATE email = VALUES(email), last_seen_at = UTC_TIMESTAMP(6)',
            );
            foreach ($events as $event) {
                $insert->execute([
                    'visitor_id' => $event['visitorId'],
                    'occurred_at' => $this->isoToMysql($event['timestamp']),
                    'page' => $event['page'],
                    'event_type' => $event['eventType'],
                    'video_id' => $event['videoId'] ?? null,
                    'section_name' => $event['section'] ?? null,
                    'duration_seconds' => $event['duration'] ?? null,
                    'email' => $event['email'] ?? null,
                ]);
                if (isset($event['email'])) {
                    $emailStatement->execute(['visitor_id' => $event['visitorId'], 'email' => $event['email']]);
                }
            }
        });
        return ['ok' => true, 'count' => count($events)];
    }

    /** @return array{events:list<array<string,mixed>>,visitorEmails:object,range:array{start:string,end:string}} */
    public function range(mixed $startValue, mixed $endValue): array
    {
        $startIso = Security::isoUtc($startValue);
        $endIso = Security::isoUtc($endValue);
        if ($startIso === null || $endIso === null) {
            throw new HttpError(400, 'Missing or invalid startDate or endDate');
        }
        $start = new DateTimeImmutable($startIso);
        $end = new DateTimeImmutable($endIso);
        if ($start > $end) throw new HttpError(400, 'Invalid date range');
        if ($start->add(new DateInterval('P366D')) < $end) {
            throw new HttpError(400, 'Date range cannot exceed 366 days');
        }
        $statement = $this->database->pdo()->prepare(
            'SELECT visitor_id, occurred_at, page, event_type, video_id, section_name, duration_seconds, email '
            . 'FROM analytics_events WHERE occurred_at BETWEEN :start_date AND :end_date ORDER BY occurred_at, id',
        );
        $statement->execute([
            'start_date' => $this->isoToMysql($startIso),
            'end_date' => $this->isoToMysql($endIso),
        ]);
        $events = [];
        $visitorIds = [];
        foreach ($statement->fetchAll() as $row) {
            $event = [
                'visitorId' => (string) $row['visitor_id'],
                'timestamp' => $this->mysqlToIso((string) $row['occurred_at']),
                'page' => (string) $row['page'],
                'eventType' => (string) $row['event_type'],
            ];
            if ($row['video_id'] !== null) $event['videoId'] = (string) $row['video_id'];
            if ($row['section_name'] !== null) $event['section'] = (string) $row['section_name'];
            if ($row['duration_seconds'] !== null) $event['duration'] = (float) $row['duration_seconds'];
            if ($row['email'] !== null) $event['email'] = (string) $row['email'];
            $events[] = $event;
            $visitorIds[(string) $row['visitor_id']] = true;
        }
        $visitorEmails = [];
        if ($visitorIds !== []) {
            $placeholders = implode(',', array_fill(0, count($visitorIds), '?'));
            $emails = $this->database->pdo()->prepare("SELECT visitor_id, email FROM visitor_emails WHERE visitor_id IN ({$placeholders})");
            $emails->execute(array_keys($visitorIds));
            foreach ($emails->fetchAll() as $row) {
                $visitorEmails[(string) $row['visitor_id']] = (string) $row['email'];
            }
        }
        return [
            'events' => $events,
            // PHP encodes an empty array as [] even when it represents a map.
            // Force object semantics so the JSON contract is always stable.
            'visitorEmails' => (object) $visitorEmails,
            'range' => ['start' => $startIso, 'end' => $endIso],
        ];
    }

    /** @return array<string,mixed>|null */
    private function parseEvent(mixed $candidate): ?array
    {
        if (!is_array($candidate)) return null;
        $visitorId = is_string($candidate['visitorId'] ?? null) ? trim($candidate['visitorId']) : '';
        $timestamp = Security::isoUtc($candidate['timestamp'] ?? null);
        $page = is_string($candidate['page'] ?? null) ? $candidate['page'] : '';
        $eventType = is_string($candidate['eventType'] ?? null) ? $candidate['eventType'] : '';
        if ($visitorId === '' || strlen($visitorId) > 128 || $timestamp === null || !in_array($page, self::PAGES, true) || !in_array($eventType, self::TYPES, true)) {
            return null;
        }
        $event = [
            'visitorId' => $visitorId,
            'timestamp' => $timestamp,
            'page' => $page,
            'eventType' => $eventType,
        ];
        $videoId = is_string($candidate['videoId'] ?? null) && strlen($candidate['videoId']) <= 256 ? trim($candidate['videoId']) : '';
        $section = is_string($candidate['section'] ?? null) && in_array($candidate['section'], self::SECTIONS, true) ? $candidate['section'] : '';
        $duration = $candidate['duration'] ?? null;
        if ($eventType === 'videoPlay' && $videoId === '') return null;
        if (in_array($eventType, ['sectionView', 'timeSpent'], true) && $section === '') return null;
        if ($eventType === 'timeSpent' && (!is_int($duration) && !is_float($duration) || !is_finite((float) $duration) || $duration < 0 || $duration > 86400)) return null;
        if ($videoId !== '') $event['videoId'] = $videoId;
        if ($section !== '') $event['section'] = $section;
        if ($eventType === 'timeSpent') $event['duration'] = (float) $duration;
        $email = Security::normalizedEmail($candidate['email'] ?? null);
        if ($email !== null) $event['email'] = $email;
        return $event;
    }

    private function isoToMysql(string $iso): string
    {
        return (new DateTimeImmutable($iso))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.v');
    }

    private function mysqlToIso(string $mysql): string
    {
        try {
            return (new DateTimeImmutable($mysql, new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z');
        } catch (Throwable) {
            return gmdate('Y-m-d\TH:i:s.v\Z');
        }
    }
}
