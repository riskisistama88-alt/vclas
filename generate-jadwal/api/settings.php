<?php
/**
 * api/settings.php
 * GET & UPDATE pengaturan sistem (key-value store)
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
$method = requireMethod(['GET', 'PUT']);

if ($method === 'GET') {
    $rows = $db->query('SELECT setting_key, setting_value FROM settings')->fetchAll();
    $settings = [];
    foreach ($rows as $row) {
        $decoded = json_decode($row['setting_value'], true);
        $settings[$row['setting_key']] = json_last_error() === JSON_ERROR_NONE ? $decoded : $row['setting_value'];
    }
    // Pastikan default tersedia walau belum pernah diset
    $settings['working_days'] = $settings['working_days'] ?? ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
    $settings['max_hours_per_day'] = $settings['max_hours_per_day'] ?? 10;

    respond($settings);
}

if ($method === 'PUT') {
    $body = getJsonBody();

    $workingDays = $body['working_days'] ?? null;
    if (!is_array($workingDays) || count($workingDays) < 3) {
        fail('working_days wajib array dan minimal 3 hari aktif.', 422);
    }
    foreach ($workingDays as $d) {
        if (!in_array($d, VALID_DAYS, true)) {
            fail("Hari '$d' tidak valid.", 422);
        }
    }

    // max_hours_per_day saat ini bersifat tetap (fixed 10), namun tetap divalidasi jika dikirim
    $maxHoursPerDay = $body['max_hours_per_day'] ?? 10;
    if (!is_numeric($maxHoursPerDay) || $maxHoursPerDay != 10) {
        fail('max_hours_per_day saat ini bersifat tetap (10 JP).', 422);
    }

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        $stmt->execute(['working_days', json_encode(array_values($workingDays))]);
        $stmt->execute(['max_hours_per_day', json_encode((int) $maxHoursPerDay)]);

        $db->commit();
        respond(['working_days' => array_values($workingDays), 'max_hours_per_day' => (int) $maxHoursPerDay]);
    } catch (Exception $e) {
        $db->rollBack();
        fail('Gagal memperbarui settings: ' . $e->getMessage(), 500);
    }
}
