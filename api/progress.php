<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

const DATA_DIR = __DIR__ . '/../data';
const SAVES_FILE = DATA_DIR . '/saves.json';
const MAX_STORED_SAVES = 50;

function respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function sanitizePlayerName(string $value): string {
    $clean = trim(strip_tags($value));
    $clean = preg_replace('/[^\p{L}\p{N} _\-]/u', '', $clean) ?? '';
    $clean = preg_replace('/\s+/', ' ', $clean) ?? '';
    $clean = substr($clean, 0, 20);
    return $clean !== '' ? $clean : 'Ksatria';
}

function ensureStorageReady(string $filePath): void {
    if (!is_dir(DATA_DIR)) {
        if (!@mkdir(DATA_DIR, 0775, true) && !is_dir(DATA_DIR)) {
            respond(500, ['ok' => false, 'error' => 'Folder data/ tidak dapat dibuat.']);
        }
    }
    if (!file_exists($filePath)) {
        if (@file_put_contents($filePath, "[]\n", LOCK_EX) === false) {
            respond(500, ['ok' => false, 'error' => 'File saves.json tidak dapat diinisialisasi.']);
        }
    }
}

function decodeSaves(string $raw): array {
    $trimmed = trim($raw);
    if ($trimmed === '') {
        return [];
    }
    $decoded = json_decode($trimmed, true);
    if (!is_array($decoded)) {
        return [];
    }
    return array_values(array_filter($decoded, static fn($item) => is_array($item) && isset($item['playerKey'])));
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

ensureStorageReady(SAVES_FILE);

if ($method === 'GET') {
    $playerName = sanitizePlayerName((string)($_GET['player'] ?? 'Ksatria'));
    $playerKey = strtolower($playerName);

    $fp = @fopen(SAVES_FILE, 'rb');
    if ($fp === false) {
        respond(500, ['ok' => false, 'error' => 'Gagal membaca data/saves.json.']);
    }
    flock($fp, LOCK_SH);
    $raw = stream_get_contents($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    $saves = decodeSaves($raw !== false ? $raw : '');
    $found = null;
    foreach ($saves as $item) {
        if (($item['playerKey'] ?? '') === $playerKey) {
            $found = $item;
            break;
        }
    }

    respond(200, [
        'ok' => true,
        'playerName' => $playerName,
        'save' => $found,
    ]);
}

if ($method === 'POST') {
    $body = file_get_contents('php://input');
    if ($body === false || trim($body) === '') {
        respond(400, ['ok' => false, 'error' => 'Body JSON kosong.']);
    }

    $input = json_decode($body, true);
    if (!is_array($input) || !isset($input['snapshot']) || !is_array($input['snapshot'])) {
        respond(422, ['ok' => false, 'error' => 'Data snapshot save tidak valid.']);
    }

    $playerName = sanitizePlayerName((string)($input['playerName'] ?? 'Ksatria'));
    $playerKey = strtolower($playerName);
    $snap = $input['snapshot'];

    if (!isset($snap['player']) || !is_array($snap['player'])) {
        respond(422, ['ok' => false, 'error' => 'Data snapshot.player wajib ada.']);
    }

    // Whitelist zoneId and sanitize nested snapshot values
    $allowedZones = ['outskirts', 'cavern', 'sanctum'];
    $zoneId = in_array($snap['zoneId'] ?? '', $allowedZones, true) ? $snap['zoneId'] : 'outskirts';
    $snap['zoneId'] = $zoneId;
    $snap['elapsedSeconds'] = max(0, (int)($snap['elapsedSeconds'] ?? 0));

    $record = [
        'playerKey' => $playerKey,
        'playerName' => $playerName,
        'updatedAt' => gmdate('c'),
        'snapshot' => $snap,
    ];

    $fp = @fopen(SAVES_FILE, 'c+b');
    if ($fp === false) {
        respond(500, ['ok' => false, 'error' => 'Gagal membuka data/saves.json untuk menulis.']);
    }
    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        respond(503, ['ok' => false, 'error' => 'File save sedang sibuk.']);
    }

    $raw = stream_get_contents($fp);
    $saves = decodeSaves($raw !== false ? $raw : '');
    $saves = array_values(array_filter($saves, static fn($item) => ($item['playerKey'] ?? '') !== $playerKey));
    array_unshift($saves, $record);
    $saves = array_slice($saves, 0, MAX_STORED_SAVES);

    $encoded = json_encode($saves, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        flock($fp, LOCK_UN);
        fclose($fp);
        respond(500, ['ok' => false, 'error' => 'Gagal mengenkode JSON save.']);
    }

    rewind($fp);
    ftruncate($fp, 0);
    fwrite($fp, $encoded . "\n");
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);

    respond(200, [
        'ok' => true,
        'playerName' => $playerName,
        'updatedAt' => $record['updatedAt'],
    ]);
}

respond(405, ['ok' => false, 'error' => 'Metode HTTP tidak didukung. Gunakan GET atau POST.']);
