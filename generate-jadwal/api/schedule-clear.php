<?php
/**
 * api/schedule-clear.php
 * DELETE -> kosongkan semua schedule_entries pada jadwal aktif
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
requireMethod(['DELETE']);

$row = $db->query('SELECT id FROM schedules WHERE is_active = 1 ORDER BY id ASC LIMIT 1')->fetch();
if (!$row) {
    fail('Tidak ada jadwal aktif.', 404);
}
$scheduleId = (int) $row['id'];

$db->beginTransaction();
try {
    $db->prepare('DELETE FROM schedule_entries WHERE schedule_id = ?')->execute([$scheduleId]);
    $db->prepare('UPDATE schedules SET total_filled_slots = 0 WHERE id = ?')->execute([$scheduleId]);
    $db->commit();
    respond(['schedule_id' => $scheduleId, 'total_filled_slots' => 0]);
} catch (Exception $e) {
    $db->rollBack();
    fail('Gagal mengosongkan jadwal: ' . $e->getMessage(), 500);
}
