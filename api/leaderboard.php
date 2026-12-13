<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const DATA_DIR = __DIR__ . '/../data';
const SCORES_FILE = DATA_DIR . '/scores.json';
const MAX_STORED_SCORES = 100;
const TOP_LIMIT = 10;

function respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function sanitizeText(string $value, int $maxLen, string $fallback): string {
    $clean = trim(strip_tags($value));
    $clean = preg_replace('/[^\p{L}\p{N} _\-]/u', '', $clean) ?? '';
    $clean = preg_replace('/\s+/', ' ', $clean) ?? '';
    if (function_exists('mb_substr')) {
        $clean = mb_substr($clean, 0, $maxLen, 'UTF-8');
    } else {
        $clean = substr($clean, 0, $maxLen);
    }
    return $clean !== '' ? $clean : $fallback;
}

function ensureStorageReady(string $filePath): void {
    if (!is_dir(DATA_DIR)) {
        if (!@mkdir(DATA_DIR, 0775, true) && !is_dir(DATA_DIR)) {
            respond(500, ['ok' => false, 'error' => 'Folder data/ tidak dapat dibuat. Periksa izin www-data.']);
        }
    }
    if (!file_exists($filePath)) {
        if (@file_put_contents($filePath, "[]\n", LOCK_EX) === false) {
            respond(500, ['ok' => false, 'error' => 'File JSON tidak dapat diinisialisasi. Periksa izin folder data/.']);
        }
    }
}

function decodeScores(string $raw): array {
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return [];
    }
    $decoded = json_decode($trimmed, true);
    if (!is_array($decoded)) {
        return [];
    }
    return array_values(array_filter($decoded, static fn($item) => is_array($item)));
}

function sortScores(array &$scores): void {
    usort($scores, static function (array $a, array $b): int {
        $scoreCmp = (int)($b['score'] ?? 0) <=> (int)($a['score'] ?? 0);
        if ($scoreCmp !== 0) {
            return $scoreCmp;
        }
        $vicCmp = (int)(!empty($b['victory'])) <=> (int)(!empty($a['victory']));
        if ($vicCmp !== 0) {
            return $vicCmp;
        }
        $timeCmp = (int)($a['timeSeconds'] ?? PHP_INT_MAX) <=> (int)($b['timeSeconds'] ?? PHP_INT_MAX);
        if ($timeCmp !== 0) {
            return $timeCmp;
        }
        return strcmp((string)($a['createdAt'] ?? ''), (string)($b['createdAt'] ?? ''));
    });
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

ensureStorageReady(SCORES_FILE);

if ($method === 'GET') {
    $fp = @fopen(SCORES_FILE, 'rb');
    if ($fp === false) {
        respond(500, ['ok' => false, 'error' => 'Gagal membaca data/scores.json.']);
    }
    flock($fp, LOCK_SH);
    $raw = stream_get_contents($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    $scores = decodeScores($raw !== false ? $raw : '');
    sortScores($scores);

    respond(200, [
        'ok' => true,
        'totalEntries' => count($scores),
        'scores' => array_slice($scores, 0, TOP_LIMIT),
    ]);
}

if ($method === 'POST') {
    $body = file_get_contents('php://input');
    if ($body === false || trim($body) === '') {
        respond(400, ['ok' => false, 'error' => 'Body JSON kosong.']);
    }

    $input = json_decode($body, true);
    if (!is_array($input)) {
        respond(400, ['ok' => false, 'error' => 'Format JSON tidak valid.']);
    }

    if (!isset($input['score']) || !is_numeric($input['score'])) {
        respond(422, ['ok' => false, 'error' => 'Field score wajib berupa angka.']);
    }

    $scoreVal = (int)$input['score'];
    if ($scoreVal < 0 || $scoreVal > 10000000) {
        respond(422, ['ok' => false, 'error' => 'Nilai score berada di luar batas wajar.']);
    }

    $entry = [
        'id' => bin2hex(random_bytes(6)),
        'name' => sanitizeText((string)($input['name'] ?? 'Ksatria'), 20, 'Ksatria'),
        'score' => $scoreVal,
        'level' => max(1, min(999, (int)($input['level'] ?? 1))),
        'gold' => max(0, min(1000000, (int)($input['gold'] ?? 0))),
        'kills' => max(0, min(100000, (int)($input['kills'] ?? 0))),
        'zone' => sanitizeText((string)($input['zone'] ?? 'Ruined Outskirts'), 36, 'Ruined Outskirts'),
        'timeSeconds' => max(0, min(86400, (int)($input['timeSeconds'] ?? 0))),
        'victory' => !empty($input['victory']),
        'createdAt' => gmdate('c'),
    ];

    $fp = @fopen(SCORES_FILE, 'c+b');
    if ($fp === false) {
        respond(500, ['ok' => false, 'error' => 'Tidak dapat membuka data/scores.json untuk menulis. Periksa izin www-data.']);
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        respond(503, ['ok' => false, 'error' => 'File sedang sibuk, coba lagi.']);
    }

    $raw = stream_get_contents($fp);
    $scores = decodeScores($raw !== false ? $raw : '');
    $scores[] = $entry;
    sortScores($scores);
    $scores = array_slice($scores, 0, MAX_STORED_SCORES);

    $rank = null;
    foreach ($scores as $index => $item) {
        if (($item['id'] ?? '') === $entry['id']) {
            $rank = $index + 1;
            break;
        }
    }

    $encoded = json_encode($scores, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        flock($fp, LOCK_UN);
        fclose($fp);
        respond(500, ['ok' => false, 'error' => 'Gagal mengenkode JSON skor.']);
    }

    rewind($fp);
    ftruncate($fp, 0);
    fwrite($fp, $encoded . "\n");
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    respond(201, [
        'ok' => true,
        'rank' => $rank,
        'entry' => $entry,
        'topScores' => array_slice($scores, 0, TOP_LIMIT),
    ]);
}

respond(405, ['ok' => false, 'error' => 'Metode HTTP tidak didukung. Gunakan GET atau POST.']);
