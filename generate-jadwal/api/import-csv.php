<?php
/**
 * api/import-csv.php
 * POST -> upload file CSV (multipart/form-data, field "file")
 *         Mendeteksi & mengimpor baris guru dan/atau baris jadwal.
 *
 * Format yang dideteksi:
 *  - Baris guru   : kolom[14] = nomor, kolom[15] = nama guru, kolom[16] = mata pelajaran
 *  - Baris jadwal : kolom[0]  = nama hari (SENIN/SELASA/.../S E N I N dll),
 *                    kolom[1] = nomor JP,
 *                    kolom[2..] = kode guru per kelas (urutan sesuai urutan kelas di DB)
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
requireMethod(['POST']);

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    fail('File CSV tidak ditemukan atau gagal diupload (field "file").', 422);
}

$tmpPath = $_FILES['file']['tmp_name'];
$handle = fopen($tmpPath, 'r');
if (!$handle) {
    fail('Gagal membuka file CSV.', 500);
}

// Normalisasi nama hari, contoh "S E N I N" -> "SENIN"
function normalizeDayToken(string $token): string {
    return strtoupper(preg_replace('/\s+/', '', trim($token)));
}

$dayLookup = [
    'SENIN' => 'Senin', 'SELASA' => 'Selasa', 'RABU' => 'Rabu',
    'KAMIS' => 'Kamis', 'JUMAT' => 'Jumat', 'SABTU' => 'Sabtu',
];

$classes = array_map(fn($c) => $c['name'], $db->query('SELECT name FROM classes ORDER BY sort_order ASC')->fetchAll());

$teacherByCode = [];
foreach ($db->query('SELECT id, code FROM teachers')->fetchAll() as $t) {
    $teacherByCode[(int) $t['code']] = (int) $t['id'];
}

$importedTeachers = 0;
$updatedTeachers = 0;
$importedSlots = 0;
$skippedRows = [];
$scheduleBuffer = []; // day => period => className => teacherId

$insertTeacher = $db->prepare(
    'INSERT INTO teachers (code, name, subject, max_hours_per_week, max_hours_per_day, max_days_per_week, color)
     VALUES (?, ?, ?, 18, 10, 5, "#3d4f9f")'
);
$updateTeacherSubject = $db->prepare('UPDATE teachers SET name = ?, subject = ? WHERE code = ?');

$rowIndex = 0;
while (($row = fgetcsv($handle)) !== false) {
    $rowIndex++;

    // --- Coba deteksi baris guru ---
    if (isset($row[14], $row[15]) && is_numeric(trim($row[14])) && trim($row[15]) !== '') {
        $code = (int) trim($row[14]);
        $name = trim($row[15]);
        $subject = trim($row[16] ?? '');

        if ($code >= 1 && $code <= 99) {
            if (isset($teacherByCode[$code])) {
                $updateTeacherSubject->execute([$name, $subject, $code]);
                $updatedTeachers++;
            } else {
                $insertTeacher->execute([$code, $name, $subject]);
                $teacherByCode[$code] = (int) $db->lastInsertId();
                $importedTeachers++;
            }
            continue;
        }
    }

    // --- Coba deteksi baris jadwal ---
    if (isset($row[0], $row[1])) {
        $dayToken = normalizeDayToken($row[0]);
        $dayName = $dayLookup[$dayToken] ?? null;
        $period = trim($row[1]);

        if ($dayName !== null && is_numeric($period) && $period >= 1 && $period <= 10) {
            foreach ($classes as $idx => $className) {
                $col = 2 + $idx;
                if (!isset($row[$col])) {
                    continue;
                }
                $codeRaw = trim($row[$col]);
                if ($codeRaw === '' || !is_numeric($codeRaw)) {
                    continue;
                }
                $code = (int) $codeRaw;
                if (!isset($teacherByCode[$code])) {
                    $skippedRows[] = "Baris $rowIndex: kode guru $code untuk kelas $className tidak dikenal.";
                    continue;
                }
                $scheduleBuffer[$dayName][(int) $period][$className] = $teacherByCode[$code];
                $importedSlots++;
            }
            continue;
        }
    }
}
fclose($handle);

// --- Simpan jadwal hasil import (jika ada) ke jadwal aktif ---
if (!empty($scheduleBuffer)) {
    $row = $db->query('SELECT id FROM schedules WHERE is_active = 1 ORDER BY id ASC LIMIT 1')->fetch();
    $scheduleId = $row ? (int) $row['id'] : null;
    if (!$scheduleId) {
        $db->exec("INSERT INTO schedules (name, is_active, total_filled_slots) VALUES ('Jadwal Utama', 1, 0)");
        $scheduleId = (int) $db->lastInsertId();
    }

    $db->beginTransaction();
    try {
        $db->prepare('DELETE FROM schedule_entries WHERE schedule_id = ?')->execute([$scheduleId]);
        $ins = $db->prepare(
            'INSERT INTO schedule_entries (schedule_id, day_name, period, class_name, teacher_id) VALUES (?, ?, ?, ?, ?)'
        );
        $filled = 0;
        foreach ($scheduleBuffer as $day => $periods) {
            foreach ($periods as $period => $classMap) {
                foreach ($classMap as $className => $teacherId) {
                    $ins->execute([$scheduleId, $day, $period, $className, $teacherId]);
                    $filled++;
                }
            }
        }
        $db->prepare('UPDATE schedules SET total_filled_slots = ? WHERE id = ?')->execute([$filled, $scheduleId]);
        $db->commit();
    } catch (Exception $e) {
        $db->rollBack();
        fail('Gagal menyimpan hasil import jadwal: ' . $e->getMessage(), 500);
    }
}

respond([
    'imported_teachers' => $importedTeachers,
    'updated_teachers'  => $updatedTeachers,
    'imported_slots'    => $importedSlots,
    'skipped'           => array_slice($skippedRows, 0, 50),
    'skipped_count'     => count($skippedRows),
]);
