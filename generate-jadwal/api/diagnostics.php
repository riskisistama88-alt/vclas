<?php
/**
 * api/diagnostics.php
 * GET -> jalankan analisis kelayakan jadwal dan kembalikan warnings/errors
 */

require_once __DIR__ . '/../config/helpers.php';

$db = getDB();
requireMethod(['GET']);

// --- Ambil data dasar ---
$settingsRows = $db->query('SELECT setting_key, setting_value FROM settings')->fetchAll();
$settings = [];
foreach ($settingsRows as $row) {
    $settings[$row['setting_key']] = json_decode($row['setting_value'], true);
}
$workingDays = $settings['working_days'] ?? ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
$maxHoursPerDay = (int) ($settings['max_hours_per_day'] ?? 10);

$classCount = (int) $db->query('SELECT COUNT(*) AS c FROM classes')->fetch()['c'];

$teachers = $db->query('SELECT * FROM teachers')->fetchAll();
$unavailRows = $db->query('SELECT teacher_id, day_name FROM teacher_unavailable_days')->fetchAll();
$unavailMap = [];
foreach ($unavailRows as $row) {
    $unavailMap[$row['teacher_id']][] = $row['day_name'];
}

$piketRows = $db->query('SELECT day_name, teacher_id FROM piket_schedule')->fetchAll();
$piketMap = []; // day_name => teacher_id
foreach ($piketRows as $row) {
    if ($row['teacher_id'] !== null) {
        $piketMap[$row['day_name']] = (int) $row['teacher_id'];
    }
}

$errors = [];
$warnings = [];

// ============================================================
// CHECK 1: TOTAL JP MATCH
// ============================================================
$totalTarget = count($workingDays) * $maxHoursPerDay * $classCount;
$totalCapacity = 0;
foreach ($teachers as $t) {
    if ((int) $t['max_hours_per_week'] > 0) {
        $totalCapacity += (int) $t['max_hours_per_week'];
    }
}

if ($totalCapacity !== $totalTarget) {
    $selisih = $totalCapacity - $totalTarget;
    $arah = $selisih > 0 ? 'lebih' : 'kurang';
    $errors[] = [
        'type'    => 'total_jp_mismatch',
        'message' => "Total kapasitas guru ($totalCapacity JP) tidak sama dengan total kebutuhan slot ($totalTarget JP) — $arah " . abs($selisih) . ' JP.',
        'suggestion' => $selisih > 0
            ? 'Kurangi alokasi maks/minggu pada beberapa guru, atau tambah kelas/hari aktif.'
            : 'Tambah alokasi maks/minggu pada beberapa guru, atau kurangi kelas/hari aktif.',
    ];
}

// ============================================================
// CHECK 2: PER-TEACHER FEASIBILITY
// ============================================================
foreach ($teachers as $t) {
    $maxWeek = (int) $t['max_hours_per_week'];
    if ($maxWeek <= 0) {
        continue;
    }
    $unavailable = $unavailMap[$t['id']] ?? [];

    $hariTersedia = 0;
    foreach ($workingDays as $day) {
        if (in_array($day, $unavailable, true)) {
            continue;
        }
        if (($piketMap[$day] ?? null) === (int) $t['id']) {
            continue;
        }
        $hariTersedia++;
    }

    $maxDay = (int) $t['max_hours_per_day'];

    if ($hariTersedia === 0) {
        $errors[] = [
            'type'    => 'teacher_no_available_day',
            'message' => "Guru {$t['name']} tidak memiliki hari tersedia sama sekali (semua hari kerja berhalangan/piket).",
            'suggestion' => 'Kurangi hari berhalangan, ubah jadwal piket, atau set alokasi guru ini menjadi 0.',
        ];
        continue;
    }

    if ($hariTersedia * $maxDay < $maxWeek) {
        $errors[] = [
            'type'    => 'teacher_capacity_insufficient',
            'message' => "Guru {$t['name']}: hari tersedia ($hariTersedia hari × $maxDay JP = " . ($hariTersedia * $maxDay) . " JP) tidak cukup untuk target $maxWeek JP/minggu.",
            'suggestion' => 'Turunkan target JP/minggu, kurangi hari berhalangan, atau naikkan maks jam/hari guru ini.',
        ];
    } elseif ($hariTersedia * $maxDay === $maxWeek) {
        $warnings[] = [
            'type'    => 'teacher_capacity_tight',
            'message' => "Guru {$t['name']}: kapasitas pas tanpa toleransi ($hariTersedia hari × $maxDay JP = $maxWeek JP). Setiap hari tersedia harus terisi penuh.",
            'suggestion' => 'Solver akan kesulitan jika ada bentrok lain — pertimbangkan memberi sedikit ruang lebih.',
        ];
    }
}

// ============================================================
// CHECK 3: PER-DAY CAPACITY
// ============================================================
foreach ($workingDays as $day) {
    $dailyNeed = $maxHoursPerDay * $classCount;
    $dailyCapacity = 0;
    foreach ($teachers as $t) {
        $maxWeek = (int) $t['max_hours_per_week'];
        if ($maxWeek <= 0) {
            continue;
        }
        $unavailable = $unavailMap[$t['id']] ?? [];
        if (in_array($day, $unavailable, true)) {
            continue;
        }
        if (($piketMap[$day] ?? null) === (int) $t['id']) {
            continue;
        }
        $dailyCapacity += min((int) $t['max_hours_per_day'], $maxWeek);
    }

    if ($dailyCapacity < $dailyNeed) {
        $errors[] = [
            'type'    => 'day_capacity_insufficient',
            'message' => "Hari $day: kapasitas guru tersedia ($dailyCapacity JP) tidak cukup untuk kebutuhan ($dailyNeed JP).",
            'suggestion' => "Kurangi guru yang berhalangan/piket pada hari $day, atau kurangi kebutuhan JP hari itu.",
        ];
    }
}

respond([
    'feasible'        => empty($errors),
    'total_target'    => $totalTarget,
    'total_capacity'  => $totalCapacity,
    'working_days'    => $workingDays,
    'class_count'     => $classCount,
    'errors'          => $errors,
    'warnings'        => $warnings,
]);
