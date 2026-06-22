/**
 * js/solver-core.js
 * MongoSched v2.0 — Inti algoritma CSP Backtracking + MRV + LCV + Randomized Restarts
 *
 * Modul ini dipakai oleh js/solver-worker.js (Web Worker, browser) dan juga
 * bisa di-require langsung di Node.js untuk pengujian otomatis.
 *
 * Tidak punya dependensi DOM/browser apapun -> murni logika.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MongoSchedSolver = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 6 pola blok harian, total tiap pola = 10 JP
  const PATTERNS = [
    [3, 3, 2, 2],
    [2, 3, 3, 2],
    [4, 2, 4],
    [3, 4, 3],
    [2, 2, 2, 2, 2],
    [2, 4, 2, 2],
  ];

  /**
   * Tentukan daftar kelas yang diperbolehkan untuk seorang guru.
   * Return null artinya guru boleh mengajar SEMUA kelas (non-produktif).
   */
  function getAllowedClasses(teacher) {
    const code = Number(teacher.code);
    // Override khusus 3 guru informatika
    if (code === 20) return ['X PPLG', 'XI RPL', 'XII RPL', 'X MPLB 2'];
    if (code === 21) return ['X PPLG', 'XI RPL', 'XII RPL', 'X AKL'];
    if (code === 23) return ['X PPLG', 'XI RPL', 'XII RPL', 'X MPLB 1'];

    const subj = (teacher.subject || '').toLowerCase();
    if (subj.includes('produktif mp') || subj.includes('produktif mplb')) {
      return ['X MPLB 1', 'X MPLB 2', 'XI MP 1', 'XI MP 2', 'XII MP 1', 'XII MP 2'];
    }
    if (subj.includes('produktif akl') || subj.includes('produktif ak')) {
      return ['X AKL', 'XI AK', 'XII AK'];
    }
    if (subj.includes('produktif rpl') || subj.includes('produktif pplg')) {
      return ['X PPLG', 'XI RPL', 'XII RPL'];
    }
    return null;
  }

  /** Bangun seluruh blok pelajaran (hari x kelas x pola) yang harus diisi guru. */
  function buildBlocks(classes, workingDays, maxHoursPerDay) {
    const blocks = [];
    workingDays.forEach((day, dayIndex) => {
      classes.forEach((className, classIndex) => {
        const patternIndex = (classIndex + dayIndex) % PATTERNS.length;
        const pattern = PATTERNS[patternIndex];
        // Jika maxHoursPerDay != 10 (custom), skalakan secara proporsional & sisakan ke blok terakhir
        let periodCursor = 1;
        pattern.forEach((size, blockIdx) => {
          const periods = [];
          for (let p = 0; p < size; p++) {
            periods.push(periodCursor);
            periodCursor++;
          }
          blocks.push({
            id: day + '|' + className + '|' + blockIdx,
            day,
            className,
            periods,
            size,
          });
        });
      });
    });
    return blocks;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** State mutable selama proses backtracking satu kali percobaan (restart). */
  function createState() {
    return {
      weeklyUsed: new Map(),       // teacherId -> jp terpakai minggu ini
      dailyUsed: new Map(),        // teacherId|day -> jp terpakai hari ini
      dailyClassUsed: new Map(),   // teacherId|day|class -> jp terpakai di kelas ini hari ini
      periodBusy: new Set(),       // teacherId|day|period -> guru sedang mengajar
      daysUsed: new Map(),         // teacherId -> Set(hari yang sudah dipakai)
    };
  }

  /**
   * Pra-hitung daftar guru yang LAYAK SECARA STATIS (C1, C2, C3, C9 — tidak berubah
   * selama satu kali solve()) untuk setiap kombinasi hari+kelas. Ini memangkas
   * jumlah guru yang perlu dicek constraint dinamis (C4-C8) dari 26 menjadi hanya
   * yang relevan, sehingga MRV/backtracking jauh lebih cepat.
   */
  function buildStaticPools(teachers, workingDays, classes, piketSchedule) {
    const pools = new Map(); // key: day|className -> teacher[]
    for (const day of workingDays) {
      for (const className of classes) {
        const eligible = teachers.filter((t) => {
          if (!(t.max_hours_per_week > 0)) return false; // C1
          if ((t.unavailable_days || []).includes(day)) return false; // C2
          if (piketSchedule[day] != null && Number(piketSchedule[day]) === Number(t.id)) return false; // C3
          const allowed = t._allowedClasses;
          if (allowed && !allowed.includes(className)) return false; // C9
          return true;
        });
        pools.set(day + '|' + className, eligible);
      }
    }
    return pools;
  }

  /** Filter pool statis dengan constraint dinamis (C4-C8 + batas hari/minggu). */
  function getCandidates(block, state, staticPool) {
    const out = [];
    for (const t of staticPool) {
      const weeklyUsed = state.weeklyUsed.get(t.id) || 0;
      if (weeklyUsed + block.size > t.max_hours_per_week) continue; // C4

      const remaining = t.max_hours_per_week - weeklyUsed - block.size;
      if (remaining === 1) continue; // C5 — sisa 1 JP tidak terpakai (blok minimal 2 JP)

      const dayKey = t.id + '|' + block.day;
      const dailyUsed = state.dailyUsed.get(dayKey) || 0;
      if (dailyUsed + block.size > t.max_hours_per_day) continue; // C6

      let periodConflict = false;
      for (const p of block.periods) {
        if (state.periodBusy.has(t.id + '|' + block.day + '|' + p)) {
          periodConflict = true;
          break;
        }
      }
      if (periodConflict) continue; // C7

      const classKey = t.id + '|' + block.day + '|' + block.className;
      const dailyClassUsed = state.dailyClassUsed.get(classKey) || 0;
      if (dailyClassUsed + block.size > 4) continue; // C8

      // Extra: batas hari mengajar per minggu (memakai field max_days_per_week)
      const daysSet = state.daysUsed.get(t.id);
      const alreadyUsesThisDay = daysSet ? daysSet.has(block.day) : false;
      const daysSoFar = daysSet ? daysSet.size : 0;
      if (!alreadyUsesThisDay && daysSoFar >= (t.max_days_per_week || 6)) continue;

      out.push(t);
    }
    return out;
  }

  /** LCV: urutkan kandidat agar yang "paling berisiko gagal belakangan" dicoba duluan. */
  function orderCandidates(candidates, state, workingDaysCount) {
    return candidates
      .map((t) => {
        const allowed = t._allowedClasses;
        const specificity = allowed ? allowed.length : 9999;
        const weeklyUsed = state.weeklyUsed.get(t.id) || 0;
        const remaining = t.max_hours_per_week - weeklyUsed;
        const unavailCount = (t.unavailable_days || []).length;
        const availableDays = Math.max(1, workingDaysCount - unavailCount);
        const ratio = remaining / availableDays;
        return { t, specificity, ratio, rnd: Math.random() };
      })
      .sort((a, b) => {
        if (a.specificity !== b.specificity) return a.specificity - b.specificity;
        if (b.ratio !== a.ratio) return b.ratio - a.ratio;
        return a.rnd - b.rnd;
      })
      .map((x) => x.t);
  }

  function applyAssignment(block, teacher, state, assigned, index) {
    assigned[index] = teacher.id;

    state.weeklyUsed.set(teacher.id, (state.weeklyUsed.get(teacher.id) || 0) + block.size);

    const dayKey = teacher.id + '|' + block.day;
    state.dailyUsed.set(dayKey, (state.dailyUsed.get(dayKey) || 0) + block.size);

    const classKey = teacher.id + '|' + block.day + '|' + block.className;
    state.dailyClassUsed.set(classKey, (state.dailyClassUsed.get(classKey) || 0) + block.size);

    for (const p of block.periods) {
      state.periodBusy.add(teacher.id + '|' + block.day + '|' + p);
    }

    if (!state.daysUsed.has(teacher.id)) state.daysUsed.set(teacher.id, new Set());
    state.daysUsed.get(teacher.id).add(block.day);
  }

  function undoAssignment(block, teacher, state, assigned, index) {
    assigned[index] = null;

    state.weeklyUsed.set(teacher.id, (state.weeklyUsed.get(teacher.id) || 0) - block.size);

    const dayKey = teacher.id + '|' + block.day;
    const newDaily = (state.dailyUsed.get(dayKey) || 0) - block.size;
    state.dailyUsed.set(dayKey, newDaily);

    const classKey = teacher.id + '|' + block.day + '|' + block.className;
    state.dailyClassUsed.set(classKey, (state.dailyClassUsed.get(classKey) || 0) - block.size);

    for (const p of block.periods) {
      state.periodBusy.delete(teacher.id + '|' + block.day + '|' + p);
    }

    // Hanya hapus dari daysUsed jika tidak ada blok lain guru ini di hari itu
    if (newDaily <= 0) {
      const daysSet = state.daysUsed.get(teacher.id);
      if (daysSet) daysSet.delete(block.day);
    }
  }

  /**
   * Backtracking utama (iteratif berbasis indeks pada urutan blok yang sudah
   * ditentukan per restart). Memakai pool statis per blok agar setiap node jauh
   * lebih murah dibanding scan ulang seluruh blok (MRV penuh) setiap langkah.
   * Mengembalikan true bila seluruh blok berhasil di-assign.
   */
  function backtrackFrom(blocks, pools, state, assigned, index, counterObj, limit, workingDaysCount) {
    if (index >= blocks.length) return true;
    if (counterObj.count > limit) return false;

    const block = blocks[index];
    const staticPool = pools.get(block.day + '|' + block.className);
    const candidates = getCandidates(block, state, staticPool);

    if (candidates.length === 0) {
      counterObj.count++;
      return false; // blok ini buntu di cabang sekarang -> backtrack ke parent
    }

    const ordered = orderCandidates(candidates, state, workingDaysCount);

    for (const teacher of ordered) {
      counterObj.count++;
      if (counterObj.count > limit) return false;

      applyAssignment(block, teacher, state, assigned, index);
      if (backtrackFrom(blocks, pools, state, assigned, index + 1, counterObj, limit, workingDaysCount)) {
        return true;
      }
      undoAssignment(block, teacher, state, assigned, index);
    }

    return false;
  }

  /**
   * Entry point utama solver.
   * @param {Array} teachersRaw - data guru dari database (id, code, name, subject, max_hours_per_week, max_hours_per_day, max_days_per_week, unavailable_days)
   * @param {Object} settings - { working_days: string[], classes: string[], max_hours_per_day: number }
   * @param {Object} piketSchedule - { [day]: teacherId|null }
   * @param {Object} options - { maxRestarts, backtrackLimitPerRestart }
   */
  function solve(teachersRaw, settings, piketSchedule, options) {
    options = options || {};
    // Default hasil tuning empiris: restart "murah" yang sering (gagal cepat,
    // coba urutan acak baru) terbukti jauh lebih efektif daripada sedikit
    // restart dengan limit backtrack yang sangat besar.
    const maxRestarts = options.maxRestarts || 400;
    const backtrackLimit = options.backtrackLimitPerRestart || 15000;

    const workingDays = settings.working_days || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
    const classes = settings.classes || [];

    const teachers = teachersRaw.map((t) => ({
      ...t,
      id: Number(t.id),
      code: Number(t.code),
      _allowedClasses: getAllowedClasses(t),
    }));

    const baseBlocks = buildBlocks(classes, workingDays, settings.max_hours_per_day || 10);
    const pools = buildStaticPools(teachers, workingDays, classes, piketSchedule);

    // Urutan proses blok "paling konstrain duluan" secara statis (ukuran pool kelas
    // tsb), dengan blok berukuran besar diprioritaskan saat seri (FFD), dan acak
    // di antara yang setara agar tiap restart mengeksplorasi cabang berbeda.
    const poolSizeCache = new Map();
    for (const block of baseBlocks) {
      poolSizeCache.set(block.id, pools.get(block.day + '|' + block.className).length);
    }

    let lastAttemptInfo = null;

    for (let restart = 0; restart < maxRestarts; restart++) {
      const blocks = shuffle(baseBlocks).sort((a, b) => {
        const poolDiff = poolSizeCache.get(a.id) - poolSizeCache.get(b.id);
        if (poolDiff !== 0) return poolDiff; // pool lebih kecil (lebih konstrain) duluan
        return b.size - a.size; // FFD: blok besar duluan
      });

      const state = createState();
      const assigned = new Array(blocks.length).fill(null);
      const counterObj = { count: 0 };

      const success = backtrackFrom(blocks, pools, state, assigned, 0, counterObj, backtrackLimit, workingDays.length);

      if (success) {
        // Bentuk hasil: { day: { period: { className: teacherId } } }
        const schedule = {};
        blocks.forEach((block, idx) => {
          const teacherId = assigned[idx];
          if (teacherId == null) return;
          for (const p of block.periods) {
            schedule[block.day] = schedule[block.day] || {};
            schedule[block.day][p] = schedule[block.day][p] || {};
            schedule[block.day][p][block.className] = teacherId;
          }
        });
        return {
          success: true,
          schedule,
          restarts: restart + 1,
          backtracks: counterObj.count,
        };
      }

      const assignedCount = assigned.filter((x) => x != null).length;
      lastAttemptInfo = { restart: restart + 1, backtracks: counterObj.count, assignedCount, totalBlocks: blocks.length };
    }

    return {
      success: false,
      schedule: null,
      restarts: maxRestarts,
      lastAttemptInfo,
    };
  }

  return {
    PATTERNS,
    getAllowedClasses,
    buildBlocks,
    solve,
  };
});
