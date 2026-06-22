<?php
/**
 * config/helpers.php
 * Helper bersama untuk seluruh endpoint api/*.php
 */

require_once __DIR__ . '/database.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

const VALID_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Kirim response JSON sukses */
function respond($data = null, int $code = 200): void {
    http_response_code($code);
    $payload = ['success' => true];
    if ($data !== null) {
        $payload['data'] = $data;
    }
    echo json_encode($payload);
    exit;
}

/** Kirim response JSON error */
function fail(string $message, int $code = 400): void {
    http_response_code($code);
    echo json_encode(['success' => false, 'error' => $message]);
    exit;
}

/** Ambil & decode body JSON request */
function getJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) {
        return [];
    }
    $data = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        fail('Body request bukan JSON valid: ' . json_last_error_msg(), 400);
    }
    return $data ?? [];
}

/** Validasi format warna HEX */
function isValidHex(string $color): bool {
    return (bool) preg_match('/^#[0-9A-Fa-f]{6}$/', $color);
}

/** Hanya izinkan method tertentu, selain itu 405 */
function requireMethod(array $allowed): string {
    $method = $_SERVER['REQUEST_METHOD'];
    if (!in_array($method, $allowed, true)) {
        fail("Method $method tidak diizinkan pada endpoint ini.", 405);
    }
    return $method;
}
