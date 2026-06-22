<?php
/**
 * api/teachers.php
 * CRUD Guru — GET, POST, PUT, DELETE
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
$method = requireMethod(['GET', 'POST', 'PUT', 'DELETE']);

switch ($method) {
    case 'GET':
        handleGet($db);
        break;
    case 'POST':
        handlePost($db);
        break;
    case 'PUT':
        handlePut($db);
        break;
    case 'DELETE':
        handleDelete($db);
        break;
}

// ============================================================
function handleGet(PDO $db): void {
    $teachers = $db->query('SELECT * FROM teachers ORDER BY code ASC')->fetchAll();

    $unavailStmt = $db->query('SELECT teacher_id, day_name FROM teacher_unavailable_days');
    $unavailMap = [];
    foreach ($unavailStmt->fetchAll() as $row) {
        $unavailMap[$row['teacher_id']][] = $row['day_name'];
    }

    $result = array_map(function ($t) use ($unavailMap) {
        return [
            'id'                 => (int) $t['id'],
            'code'               => (int) $t['code'],
            'name'               => $t['name'],
            'subject'            => $t['subject'],
            'max_hours_per_week' => (int) $t['max_hours_per_week'],
            'max_hours_per_day'  => (int) $t['max_hours_per_day'],
            'max_days_per_week'  => (int) $t['max_days_per_week'],
            'color'              => $t['color'],
            'unavailable_days'   => $unavailMap[$t['id']] ?? [],
        ];
    }, $teachers);

    respond($result);
}

// ============================================================
function validateTeacherInput(array $body, PDO $db, ?int $excludeId = null): array {
    $errors = [];

    $name = trim($body['name'] ?? '');
    if (strlen($name) < 3) {
        $errors[] = 'Nama guru wajib diisi, minimal 3 karakter.';
    }

    $code = $body['code'] ?? null;
    if (!is_numeric($code) || $code < 1 || $code > 99) {
        $errors[] = 'Kode guru wajib angka 1-99.';
    } else {
        $sql = 'SELECT id FROM teachers WHERE code = ?' . ($excludeId ? ' AND id != ?' : '');
        $params = $excludeId ? [$code, $excludeId] : [$code];
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        if ($stmt->fetch()) {
            $errors[] = "Kode guru $code sudah digunakan guru lain.";
        }
    }

    $maxWeek = $body['max_hours_per_week'] ?? null;
    if (!is_numeric($maxWeek) || $maxWeek < 0 || $maxWeek > 40) {
        $errors[] = 'Alokasi maks/minggu harus angka 0-40.';
    }

    $maxDay = $body['max_hours_per_day'] ?? null;
    if (!is_numeric($maxDay) || $maxDay < 2 || $maxDay > 10) {
        $errors[] = 'Maks jam/hari harus angka 2-10.';
    }

    $maxDaysWeek = $body['max_days_per_week'] ?? null;
    if (!is_numeric($maxDaysWeek) || $maxDaysWeek < 1 || $maxDaysWeek > 6) {
        $errors[] = 'Maks hari mengajar/minggu harus angka 1-6.';
    }

    $color = $body['color'] ?? '#7b3ff2';
    if (!isValidHex($color)) {
        $errors[] = 'Format warna tidak valid (harus HEX, contoh #7b3ff2).';
    }

    $unavailableDays = $body['unavailable_days'] ?? [];
    if (!is_array($unavailableDays)) {
        $errors[] = 'unavailable_days harus berupa array.';
    } else {
        foreach ($unavailableDays as $d) {
            if (!in_array($d, VALID_DAYS, true)) {
                $errors[] = "Hari '$d' tidak valid.";
                break;
            }
        }
    }

    if (!empty($errors)) {
        fail(implode(' ', $errors), 422);
    }

    return [
        'name'               => $name,
        'subject'            => trim($body['subject'] ?? ''),
        'code'               => (int) $code,
        'max_hours_per_week' => (int) $maxWeek,
        'max_hours_per_day'  => (int) $maxDay,
        'max_days_per_week'  => (int) $maxDaysWeek,
        'color'              => $color,
        'unavailable_days'   => array_values(array_unique($unavailableDays)),
    ];
}

// ============================================================
function handlePost(PDO $db): void {
    $body = getJsonBody();
    $data = validateTeacherInput($body, $db);

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'INSERT INTO teachers (code, name, subject, max_hours_per_week, max_hours_per_day, max_days_per_week, color)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $data['code'], $data['name'], $data['subject'],
            $data['max_hours_per_week'], $data['max_hours_per_day'],
            $data['max_days_per_week'], $data['color'],
        ]);
        $newId = (int) $db->lastInsertId();

        insertUnavailableDays($db, $newId, $data['unavailable_days']);

        $db->commit();
        respond(['id' => $newId], 201);
    } catch (Exception $e) {
        $db->rollBack();
        fail('Gagal menambah guru: ' . $e->getMessage(), 500);
    }
}

// ============================================================
function handlePut(PDO $db): void {
    $body = getJsonBody();
    $id = $body['id'] ?? null;
    if (!is_numeric($id)) {
        fail('id guru wajib disertakan.', 422);
    }

    $exists = $db->prepare('SELECT id FROM teachers WHERE id = ?');
    $exists->execute([$id]);
    if (!$exists->fetch()) {
        fail('Guru tidak ditemukan.', 404);
    }

    $data = validateTeacherInput($body, $db, (int) $id);

    $db->beginTransaction();
    try {
        $stmt = $db->prepare(
            'UPDATE teachers SET code=?, name=?, subject=?, max_hours_per_week=?, max_hours_per_day=?, max_days_per_week=?, color=? WHERE id=?'
        );
        $stmt->execute([
            $data['code'], $data['name'], $data['subject'],
            $data['max_hours_per_week'], $data['max_hours_per_day'],
            $data['max_days_per_week'], $data['color'], $id,
        ]);

        $del = $db->prepare('DELETE FROM teacher_unavailable_days WHERE teacher_id = ?');
        $del->execute([$id]);
        insertUnavailableDays($db, (int) $id, $data['unavailable_days']);

        $db->commit();
        respond(['id' => (int) $id]);
    } catch (Exception $e) {
        $db->rollBack();
        fail('Gagal memperbarui guru: ' . $e->getMessage(), 500);
    }
}

// ============================================================
function handleDelete(PDO $db): void {
    $body = getJsonBody();
    $id = $body['id'] ?? null;
    if (!is_numeric($id)) {
        fail('id guru wajib disertakan.', 422);
    }

    $stmt = $db->prepare('DELETE FROM teachers WHERE id = ?');
    $stmt->execute([$id]);

    if ($stmt->rowCount() === 0) {
        fail('Guru tidak ditemukan.', 404);
    }

    respond(['id' => (int) $id]);
}

// ============================================================
function insertUnavailableDays(PDO $db, int $teacherId, array $days): void {
    if (empty($days)) {
        return;
    }
    $stmt = $db->prepare('INSERT INTO teacher_unavailable_days (teacher_id, day_name) VALUES (?, ?)');
    foreach ($days as $day) {
        $stmt->execute([$teacherId, $day]);
    }
}
