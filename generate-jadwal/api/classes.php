<?php
/**
 * api/classes.php
 * CRUD Kelas — GET, POST, DELETE
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
$method = requireMethod(['GET', 'POST', 'DELETE']);

const MIN_CLASSES = 2;
const MAX_CLASSES = 12;

switch ($method) {
    case 'GET':
        $classes = $db->query('SELECT name, sort_order FROM classes ORDER BY sort_order ASC, id ASC')->fetchAll();
        respond(array_map(fn($c) => $c['name'], $classes));
        break;

    case 'POST':
        $body = getJsonBody();
        $name = trim($body['name'] ?? '');
        if ($name === '') {
            fail('Nama kelas wajib diisi.', 422);
        }

        $count = (int) $db->query('SELECT COUNT(*) AS c FROM classes')->fetch()['c'];
        if ($count >= MAX_CLASSES) {
            fail('Maksimal ' . MAX_CLASSES . ' kelas sudah tercapai.', 422);
        }

        $check = $db->prepare('SELECT id FROM classes WHERE name = ?');
        $check->execute([$name]);
        if ($check->fetch()) {
            fail("Kelas '$name' sudah ada.", 422);
        }

        $nextOrder = $count + 1;
        $stmt = $db->prepare('INSERT INTO classes (name, sort_order) VALUES (?, ?)');
        $stmt->execute([$name, $nextOrder]);

        respond(['id' => (int) $db->lastInsertId(), 'name' => $name], 201);
        break;

    case 'DELETE':
        $body = getJsonBody();
        $name = trim($body['name'] ?? '');
        if ($name === '') {
            fail('Nama kelas wajib diisi.', 422);
        }

        $count = (int) $db->query('SELECT COUNT(*) AS c FROM classes')->fetch()['c'];
        if ($count <= MIN_CLASSES) {
            fail('Minimal ' . MIN_CLASSES . ' kelas harus tetap ada.', 422);
        }

        $stmt = $db->prepare('DELETE FROM classes WHERE name = ?');
        $stmt->execute([$name]);
        if ($stmt->rowCount() === 0) {
            fail('Kelas tidak ditemukan.', 404);
        }

        respond(['name' => $name]);
        break;
}
