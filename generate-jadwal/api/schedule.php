<?php
/**
 * api/schedule.php
 * GET   -> ambil jadwal aktif lengkap
 * POST  -> simpan jadwal baru (hasil solver), replace seluruh entry
 * PUT   -> update 1 slot manual (mendukung blok berdurasi > 1 JP)
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
$method = requireMethod(['GET', 'POST', 'PUT']);

function getActiveScheduleId(PDO $db): int {
    $row = $db->query('SELECT id FROM schedules WHERE is_active = 1 ORDER BY id ASC LIMIT 1')->fetch();
    if (!$row) {
        // Auto-buat jadwal aktif jika belum ada (failsafe)
        $db->exec("INSERT INTO schedules (name, is_active, total_filled_slots) VALUES ('Jadwal Utama', 1, 0)");
        return (int) $db->lastInsertId();
    }
    return (int) $row['id'];
}

if ($method === 'GET') {
    $scheduleId = getActiveScheduleId($db);
    $stmt = $db->prepare(
        'SELECT day_name, period, class_name, teacher_id FROM schedule_entries WHERE schedule_id = ? AND teacher_id IS NOT NULL'
    );
    $stmt->execute([$scheduleId]);

    $result = [];
    foreach ($stmt->fetchAll() as $row) {
        $day = $row['day_name'];
        $period = (string) $row['period'];
        $result[$day][$period][$row['class_name']] = (int) $row['teacher_id'];
    }

    respond($result);
}

if ($method === 'POST') {
    $body = getJsonBody();
    $schedule = $body['schedule'] ?? null;
    if (!is_array($schedule)) {
        fail('Body harus berisi objek "schedule".', 422);
    }

    $scheduleId = getActiveScheduleId($db);

    $db->beginTransaction();
    try {
        $del = $db->prepare('DELETE FROM schedule_entries WHERE schedule_id = ?');
        $del->execute([$scheduleId]);

        $ins = $db->prepare(
            'INSERT INTO schedule_entries (schedule_id, day_name, period, class_name, teacher_id) VALUES (?, ?, ?, ?, ?)'
        );

        $filledCount = 0;
        foreach ($schedule as $day => $periods) {
            if (!in_array($day, VALID_DAYS, true) || !is_array($periods)) {
                continue;
            }
            foreach ($periods as $period => $classes) {
                if (!is_array($classes)) {
                    continue;
                }
                foreach ($classes as $className => $teacherId) {
                    if ($teacherId === null || $teacherId === '' ) {
                        continue;
                    }
                    $ins->execute([$scheduleId, $day, (int) $period, $className, (int) $teacherId]);
                    $filledCount++;
                }
            }
        }

        $upd = $db->prepare('UPDATE schedules SET total_filled_slots = ? WHERE id = ?');
        $upd->execute([$filledCount, $scheduleId]);

        $db->commit();
        respond(['schedule_id' => $scheduleId, 'total_filled_slots' => $filledCount]);
    } catch (Exception $e) {
        $db->rollBack();
        fail('Gagal menyimpan jadwal: ' . $e->getMessage(), 500);
    }
}

if ($method === 'PUT') {
    $body = getJsonBody();
    $day = $body['day_name'] ?? null;
    $period = $body['period'] ?? null;
    $className = $body['class_name'] ?? null;
    $teacherId = array_key_exists('teacher_id', $body) ? $body['teacher_id'] : null;
    $duration = $body['duration'] ?? 1;

    if (!in_array($day, VALID_DAYS, true)) {
        fail('day_name tidak valid.', 422);
    }
    if (!is_numeric($period) || $period < 1 || $period > 10) {
        fail('period harus angka 1-10.', 422);
    }
    if (empty($className)) {
        fail('class_name wajib diisi.', 422);
    }
    if (!is_numeric($duration) || $duration < 1 || $duration > 4) {
        fail('duration harus angka 1-4.', 422);
    }
    if ($teacherId !== null && !is_numeric($teacherId)) {
        fail('teacher_id harus angka atau null.', 422);
    }

    $period = (int) $period;
    $duration = (int) $duration;
    $scheduleId = getActiveScheduleId($db);

    // Ambil seluruh entry kelas/hari ini untuk deteksi blok lama
    $stmt = $db->prepare(
        'SELECT period, teacher_id FROM schedule_entries WHERE schedule_id = ? AND day_name = ? AND class_name = ?'
    );
    $stmt->execute([$scheduleId, $day, $className]);
    $existingMap = [];
    foreach ($stmt->fetchAll() as $row) {
        $existingMap[(int) $row['period']] = $row['teacher_id'] !== null ? (int) $row['teacher_id'] : null;
    }

    // Deteksi blok lama yang konsisten (guru sama) mulai dari $period
    $oldTeacherAtStart = $existingMap[$period] ?? null;
    $periodsToClear = [];
    if ($oldTeacherAtStart !== null) {
        $p = $period;
        while (isset($existingMap[$p]) && $existingMap[$p] === $oldTeacherAtStart) {
            $periodsToClear[] = $p;
            $p++;
        }
    }

    $newPeriods = [];
    for ($p = $period; $p < $period + $duration && $p <= 10; $p++) {
        $newPeriods[] = $p;
    }

    // Cek bentrok: guru baru sudah mengajar kelas lain di hari & periode yang sama?
    $conflicts = [];
    if ($teacherId !== null) {
        $placeholders = implode(',', array_fill(0, count($newPeriods), '?'));
        $conflictStmt = $db->prepare(
            "SELECT period, class_name FROM schedule_entries
             WHERE schedule_id = ? AND day_name = ? AND teacher_id = ? AND class_name != ? AND period IN ($placeholders)"
        );
        $conflictStmt->execute(array_merge([$scheduleId, $day, $teacherId, $className], $newPeriods));
        foreach ($conflictStmt->fetchAll() as $row) {
            $conflicts[] = "JP {$row['period']} (sudah mengajar di {$row['class_name']})";
        }
    }

    $db->beginTransaction();
    try {
        // Hapus blok lama
        if (!empty($periodsToClear)) {
            $ph = implode(',', array_fill(0, count($periodsToClear), '?'));
            $delStmt = $db->prepare(
                "DELETE FROM schedule_entries WHERE schedule_id = ? AND day_name = ? AND class_name = ? AND period IN ($ph)"
            );
            $delStmt->execute(array_merge([$scheduleId, $day, $className], $periodsToClear));
        }

        // Hapus dulu entry pada rentang baru (kalau ada sisa dari blok berbeda) lalu insert ulang
        $ph2 = implode(',', array_fill(0, count($newPeriods), '?'));
        $delNew = $db->prepare(
            "DELETE FROM schedule_entries WHERE schedule_id = ? AND day_name = ? AND class_name = ? AND period IN ($ph2)"
        );
        $delNew->execute(array_merge([$scheduleId, $day, $className], $newPeriods));

        if ($teacherId !== null) {
            $insStmt = $db->prepare(
                'INSERT INTO schedule_entries (schedule_id, day_name, period, class_name, teacher_id) VALUES (?, ?, ?, ?, ?)'
            );
            foreach ($newPeriods as $p) {
                $insStmt->execute([$scheduleId, $day, $p, $className, $teacherId]);
            }
        }

        $countStmt = $db->prepare('SELECT COUNT(*) AS c FROM schedule_entries WHERE schedule_id = ? AND teacher_id IS NOT NULL');
        $countStmt->execute([$scheduleId]);
        $filled = (int) $countStmt->fetch()['c'];
        $db->prepare('UPDATE schedules SET total_filled_slots = ? WHERE id = ?')->execute([$filled, $scheduleId]);

        $db->commit();
        respond([
            'day_name'   => $day,
            'period'     => $period,
            'class_name' => $className,
            'teacher_id' => $teacherId !== null ? (int) $teacherId : null,
            'duration'   => count($newPeriods),
            'conflicts'  => $conflicts,
        ]);
    } catch (Exception $e) {
        $db->rollBack();
        fail('Gagal memperbarui slot: ' . $e->getMessage(), 500);
    }
}
