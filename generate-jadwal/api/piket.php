<?php
/**
 * api/piket.php
 * GET & UPDATE jadwal guru piket mingguan
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
$method = requireMethod(['GET', 'PUT']);

if ($method === 'GET') {
    $rows = $db->query('SELECT day_name, teacher_id FROM piket_schedule')->fetchAll();
    $result = [];
    foreach ($rows as $row) {
        $result[$row['day_name']] = $row['teacher_id'] !== null ? (int) $row['teacher_id'] : null;
    }
    respond($result);
}

if ($method === 'PUT') {
    $body = getJsonBody();
    $day = $body['day_name'] ?? null;
    $teacherId = array_key_exists('teacher_id', $body) ? $body['teacher_id'] : null;

    if (!in_array($day, VALID_DAYS, true)) {
        fail('day_name tidak valid.', 422);
    }
    if ($teacherId !== null && !is_numeric($teacherId)) {
        fail('teacher_id harus angka atau null.', 422);
    }

    if ($teacherId !== null) {
        $check = $db->prepare('SELECT id FROM teachers WHERE id = ?');
        $check->execute([$teacherId]);
        if (!$check->fetch()) {
            fail('Guru tidak ditemukan.', 404);
        }
    }

    $stmt = $db->prepare(
        'INSERT INTO piket_schedule (day_name, teacher_id) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE teacher_id = VALUES(teacher_id)'
    );
    $stmt->execute([$day, $teacherId]);

    respond(['day_name' => $day, 'teacher_id' => $teacherId !== null ? (int) $teacherId : null]);
}
