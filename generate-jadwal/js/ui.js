/**
 * js/ui.js
 * MongoSched v2.0 — Fungsi rendering UI (tidak menyimpan state, hanya membaca
 * `state` global dari app.js dan menghasilkan/menulis markup HTML).
 *
 * Asumsi desain (lihat README untuk penjelasan lengkap):
 * Grid jadwal gabungan ("Semua Kelas") disusun berdasarkan NOMOR JAM PELAJARAN
 * (0-10) yang seragam untuk seluruh hari kerja, memakai jam Senin-Kamis sebagai
 * acuan baris. Jadwal waktu Jumat (yang sedikit berbeda durasinya) tetap
 * ditampilkan apa adanya lewat tombol "Lihat Jadwal Waktu" di Dashboard.
 */

// ============================================================
// KONSTANTA WAKTU (PRD §6)
// ============================================================
const PERIOD_ROWS = [
  { key: 'p0', period: 0, type: 'special', time: '06:30–07:00', label: 'Sholat Dhuha / Tadarus (Senin: Upacara/Perwalian)' },
  { key: 'p1', period: 1, type: 'period', time: '07:00–07:40' },
  { key: 'p2', period: 2, type: 'period', time: '07:40–08:20' },
  { key: 'p3', period: 3, type: 'period', time: '08:20–09:00' },
  { key: 'b1', type: 'break', time: '09:00–09:30', label: 'ISTIRAHAT I' },
  { key: 'p4', period: 4, type: 'period', time: '09:30–10:10' },
  { key: 'p5', period: 5, type: 'period', time: '10:10–10:50' },
  { key: 'p6', period: 6, type: 'period', time: '10:50–11:30' },
  { key: 'p7', period: 7, type: 'period', time: '11:35–12:15' },
  { key: 'b2', type: 'break', time: '12:15–13:00', label: 'ISTIRAHAT II / SHOLAT DZUHUR' },
  { key: 'p8', period: 8, type: 'period', time: '13:00–13:40' },
  { key: 'p9', period: 9, type: 'period', time: '13:40–14:20' },
  { key: 'p10', period: 10, type: 'period', time: '14:20–15:00' },
];

const JUMAT_TIME_TABLE = [
  ['0', '06:30–07:00', 'Sholat Dhuha / Tadarus'],
  ['1', '07:00–07:35', 'Jam ke-1'],
  ['2', '07:35–08:10', 'Jam ke-2'],
  ['3', '08:10–08:45', 'Jam ke-3'],
  ['4', '08:45–09:20', 'Jam ke-4'],
  ['—', '09:20–09:50', 'ISTIRAHAT I'],
  ['5', '09:50–10:25', 'Jam ke-5'],
  ['6', '10:25–11:00', 'Jam ke-6'],
  ['7', '11:00–11:35', 'Jam ke-7'],
  ['—', '11:35–13:00', 'SHOLAT JUMAT & ISHOMA'],
  ['8', '13:00–13:35', 'Jam ke-8'],
  ['9', '13:35–14:10', 'Jam ke-9'],
  ['10', '14:10–14:45', 'Jam ke-10'],
  ['—', '14:45–15:00', '🧹 Jumat Bersih'],
];

const NORMAL_TIME_TABLE = [
  ['0', '06:30–07:00', 'Sholat Dhuha / Tadarus (Senin: Upacara/Perwalian)'],
  ['1', '07:00–07:40', 'Jam ke-1'],
  ['2', '07:40–08:20', 'Jam ke-2'],
  ['3', '08:20–09:00', 'Jam ke-3'],
  ['—', '09:00–09:30', 'ISTIRAHAT I'],
  ['4', '09:30–10:10', 'Jam ke-4'],
  ['5', '10:10–10:50', 'Jam ke-5'],
  ['6', '10:50–11:30', 'Jam ke-6'],
  ['7', '11:35–12:15', 'Jam ke-7'],
  ['—', '12:15–13:00', 'ISTIRAHAT II / SHOLAT DZUHUR'],
  ['8', '13:00–13:40', 'Jam ke-8'],
  ['9', '13:40–14:20', 'Jam ke-9'],
  ['10', '14:20–15:00', 'Jam ke-10'],
];

const DAY_SPACER_CLASSES = ['day-spacer-1', 'day-spacer-2', 'day-spacer-3', 'day-spacer-4', 'day-spacer-5'];

// ============================================================
// HELPERS
// ============================================================
function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTeacherById(state, id) {
  if (id == null) return null;
  return state.teachers.find((t) => t.id === Number(id)) || null;
}

function getEntry(state, day, period, className) {
  const d = state.schedule[day];
  if (!d) return null;
  const p = d[String(period)];
  if (!p) return null;
  const teacherId = p[className];
  return teacherId == null ? null : teacherId;
}

function teacherDisplayCode(teacher) {
  return teacher.code === 26 ? 'T' : String(teacher.code);
}

// ============================================================
// TOASTS
// ============================================================
function showToast(type, message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const icons = { success: 'check_circle', error: 'error', warning: 'warning', info: 'info' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span class="material-symbols-rounded" style="font-size:18px">${icons[type] || 'info'}</span><span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.3s ease';
    setTimeout(() => el.remove(), 300);
  }, 4000);
}

// ============================================================
// MODAL HELPERS
// ============================================================
function openModal(id) {
  document.getElementById(id).classList.add('show');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('show');
}

// ============================================================
// SIDEBAR STATS
// ============================================================
function renderSidebarStats(state) {
  const el = document.getElementById('sidebar-stats');
  if (!el) return;
  const activeTeachers = state.teachers.filter((t) => t.max_hours_per_week > 0).length;
  el.innerHTML = `
    <div class="text-xs text-[#7d9097] uppercase tracking-wider mb-1">Ringkasan</div>
    <div class="text-sm text-white font-semibold">${state.teachers.length} Guru &middot; ${state.classes.length} Kelas</div>
    <div class="text-xs text-[#7d9097] mt-1">${activeTeachers} guru aktif mengajar</div>
  `;
}

// ============================================================
// TAB 1: DASHBOARD — STATS CARDS
// ============================================================
function computeFillStats(state) {
  const workingDays = state.settings.working_days || [];
  const maxHoursPerDay = state.settings.max_hours_per_day || 10;
  const total = workingDays.length * maxHoursPerDay * state.classes.length;
  let filled = 0;
  for (const day of Object.keys(state.schedule)) {
    for (const period of Object.keys(state.schedule[day])) {
      filled += Object.keys(state.schedule[day][period]).length;
    }
  }
  return { filled, total, rate: total > 0 ? Math.round((filled / total) * 100) : 0 };
}

function renderStatsCards(state) {
  const el = document.getElementById('stats-cards');
  if (!el) return;
  const { filled, total, rate } = computeFillStats(state);
  const activeTeachers = state.teachers.filter((t) => t.max_hours_per_week > 0).length;

  el.innerHTML = `
    <div class="stat-card">
      <div class="flex items-center gap-2 text-[#6b7b7e] text-xs font-medium uppercase tracking-wide"><span class="material-symbols-rounded" style="font-size:18px">groups</span>Guru &amp; Kelas</div>
      <div class="text-2xl font-bold text-[#001e2b] mt-1.5">${activeTeachers} Guru &middot; ${state.classes.length} Kelas</div>
    </div>
    <div class="stat-card">
      <div class="flex items-center gap-2 text-[#6b7b7e] text-xs font-medium uppercase tracking-wide"><span class="material-symbols-rounded" style="font-size:18px">schedule</span>Durasi Belajar</div>
      <div class="text-2xl font-bold text-[#001e2b] mt-1.5">07:00 – 15:00 <span class="text-sm font-medium text-[#6b7b7e]">(10 JP)</span></div>
    </div>
    <div class="stat-card">
      <div class="flex items-center gap-2 text-[#6b7b7e] text-xs font-medium uppercase tracking-wide"><span class="material-symbols-rounded" style="font-size:18px">donut_large</span>Rasio Jam Terisi</div>
      <div class="text-2xl font-bold text-[#001e2b] mt-1.5">${rate}% <span class="text-sm font-medium text-[#6b7b7e]">(${filled}/${total} JP)</span></div>
    </div>
    <div class="stat-card">
      <div class="flex items-center gap-2 text-[#6b7b7e] text-xs font-medium uppercase tracking-wide"><span class="material-symbols-rounded" style="font-size:18px">verified</span>Validasi</div>
      <div class="text-lg font-bold ${filled > 0 ? 'text-[#00684a]' : 'text-[#6b7b7e]'} mt-1.5">${filled > 0 ? 'No Overlaps & Blocks Valid' : 'Belum ada jadwal'}</div>
    </div>
  `;
}

// ============================================================
// TAB 1: MASTER GRID — LAYOUT BERTUMPUK PER HARI (PORTRAIT)
// Tiap hari jadi blok tabel sendiri (judul hari + 12 kolom kelas), disusun
// vertikal ke bawah. Cocok untuk halaman potrait / layar sempit, mengikuti
// gaya tabel jadwal sekolah konvensional.
// ============================================================
function renderDayBlockTable(state, day, dayIndex) {
  const classes = state.classes;
  const useCodeMode = state.ui.useCodeMode;
  const totalCols = classes.length + 2; // kolom Waktu + JP + tiap kelas

  let head = `<thead>
    <tr><th class="day-block-title" colspan="${totalCols}">${escapeHtml(day)}</th></tr>
    <tr class="col-header">
      <th class="col-waktu">Waktu</th>
      <th class="col-jp">JP</th>
      ${classes.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}
    </tr>
  </thead>`;

  let body = '<tbody>';
  PERIOD_ROWS.forEach((row) => {
    if (row.type === 'special' || row.type === 'break') {
      const rowClass = row.type === 'break' ? 'row-break' : 'row-special';
      body += `<tr class="${rowClass}"><td class="col-waktu">${row.time}</td><td colspan="${totalCols - 1}" class="merged-label">${escapeHtml(row.label)}</td></tr>`;
      return;
    }
    body += `<tr><td class="col-waktu">${row.time}</td><td class="col-jp">${row.period}</td>`;
    classes.forEach((className) => {
      const teacherId = getEntry(state, day, row.period, className);
      const { html, style, cls } = renderSlotCellInner(state, teacherId, useCodeMode);
      const safeClass = escapeHtml(className).replace(/'/g, "\\'");
      const safeDay = escapeHtml(day).replace(/'/g, "\\'");
      body += `<td class="slot-cell ${cls}" style="${style}" onclick="AppActions.openSlotModal('${safeDay}', ${row.period}, '${safeClass}')">${html || '<span class="text-[#d1d5db]">-</span>'}</td>`;
    });
    body += '</tr>';
  });
  body += '</tbody>';

  return `<table class="grid-jadwal-stacked">${head}${body}</table>`;
}

function renderStackedDaysGrid(state) {
  const workingDays = state.settings.working_days || [];
  let html = '';
  workingDays.forEach((day, idx) => {
    html += renderDayBlockTable(state, day, idx);
    if (idx < workingDays.length - 1) {
      html += `<div class="day-block-spacer spacer-${(idx % 5) + 1}"></div>`;
    }
  });
  return html;
}

// ============================================================
// TAB 1: MASTER GRID — MODE "SEMUA KELAS"
// ============================================================
function renderSlotCellInner(state, teacherId, useCodeMode) {
  if (teacherId == null) return { html: '', style: '', cls: 'empty' };
  const teacher = getTeacherById(state, teacherId);
  if (!teacher) return { html: '?', style: '', cls: 'empty' };

  if (useCodeMode) {
    return {
      html: `<span class="font-mono font-bold" style="color:${teacher.color}">${teacherDisplayCode(teacher)}</span>`,
      style: `background:${teacher.color}1a;`,
      cls: '',
    };
  }
  return {
    html: `<span class="slot-name">${escapeHtml(teacher.name.split(',')[0])}</span><span class="slot-subject">${escapeHtml(teacher.subject || '')}</span>`,
    style: `border-left:3px solid ${teacher.color};`,
    cls: '',
  };
}

// Grid gabungan "Semua Kelas": baris disusun per nomor JP (0-10, seragam untuk
// semua hari), dengan kolom dikelompokkan per hari lalu per kelas. Sub-header
// kelas disejajarkan langsung di bawah header hari memakai colspan yang sama.
function renderAllClassesGridFixed(state) {
  const workingDays = state.settings.working_days || [];
  const classes = state.classes;
  const useCodeMode = state.ui.useCodeMode;

  let theadRow1 = `<th class="col-jam" rowspan="2">JAM</th>`;
  let theadRow2 = '';
  workingDays.forEach((day, i) => {
    theadRow1 += `<th class="day-header" colspan="${classes.length}">${escapeHtml(day)}</th>`;
    classes.forEach((c) => {
      theadRow2 += `<th>${escapeHtml(c)}</th>`;
    });
    if (i < workingDays.length - 1) {
      theadRow1 += `<th class="${DAY_SPACER_CLASSES[i % 5]}" rowspan="2" style="width:6px;padding:0;"></th>`;
      theadRow2 += '';
    }
  });

  let bodyRows = '';
  PERIOD_ROWS.forEach((row) => {
    const totalCols = workingDays.length * classes.length + (workingDays.length - 1);
    if (row.type === 'special' || row.type === 'break') {
      const rowClass = row.type === 'break' ? 'row-break' : 'row-special';
      bodyRows += `<tr class="${rowClass}"><td class="col-jam">${row.time}</td><td colspan="${totalCols}">${escapeHtml(row.label)}</td></tr>`;
      return;
    }
    let rowHtml = `<tr><td class="col-jam">JP ${row.period} &middot; ${row.time}</td>`;
    workingDays.forEach((day, i) => {
      classes.forEach((className) => {
        const teacherId = getEntry(state, day, row.period, className);
        const { html, style, cls } = renderSlotCellInner(state, teacherId, useCodeMode);
        const safeClass = escapeHtml(className).replace(/'/g, "\\'");
        const safeDay = escapeHtml(day).replace(/'/g, "\\'");
        rowHtml += `<td class="slot-cell ${cls}" style="${style}" onclick="AppActions.openSlotModal('${safeDay}', ${row.period}, '${safeClass}')">${html || '<span class="text-[#d1d5db]">-</span>'}</td>`;
      });
      if (i < workingDays.length - 1) rowHtml += `<td class="${DAY_SPACER_CLASSES[i % 5]}" style="padding:0;"></td>`;
    });
    rowHtml += '</tr>';
    bodyRows += rowHtml;
  });

  return `
    <table class="grid-jadwal">
      <thead>
        <tr>${theadRow1}</tr>
        <tr class="sub-header">${theadRow2}</tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;
}

// ============================================================
// TAB 1: MASTER GRID — MODE "PER KELAS"
// ============================================================
function renderPerClassGrid(state, className) {
  const workingDays = state.settings.working_days || [];
  const useCodeMode = state.ui.useCodeMode;

  let thead = `<tr><th>Pelajaran / Rehat</th><th>Waktu JP</th>${workingDays.map((d) => `<th>${escapeHtml(d)}</th>`).join('')}</tr>`;

  let body = '';
  PERIOD_ROWS.forEach((row) => {
    if (row.type === 'special' || row.type === 'break') {
      const rowClass = row.type === 'break' ? 'row-break' : 'row-special';
      body += `<tr class="${rowClass}"><td class="col-jam" style="position:static">${escapeHtml(row.label)}</td><td>${row.time}</td>${workingDays.map(() => `<td>—</td>`).join('')}</tr>`;
      return;
    }
    let rowHtml = `<tr><td class="col-jam" style="position:static">JP ${row.period}</td><td>${row.time}</td>`;
    workingDays.forEach((day) => {
      const teacherId = getEntry(state, day, row.period, className);
      const { html, style, cls } = renderSlotCellInner(state, teacherId, useCodeMode);
      const safeClass = escapeHtml(className).replace(/'/g, "\\'");
      const safeDay = escapeHtml(day).replace(/'/g, "\\'");
      rowHtml += `<td class="slot-cell ${cls}" style="${style}" onclick="AppActions.openSlotModal('${safeDay}', ${row.period}, '${safeClass}')">${html || '<span class="text-[#d1d5db]">-</span>'}</td>`;
    });
    rowHtml += '</tr>';
    body += rowHtml;
  });

  return `<table class="grid-jadwal"><thead>${thead}</thead><tbody>${body}</tbody></table>`;
}

function renderMasterGrid(state) {
  const wrap = document.getElementById('master-grid-wrap');
  if (!wrap) return;
  wrap.className = `grid-jadwal-wrap grid-scale-${state.ui.gridScale}`;

  if (state.ui.selectedClass === '__all__') {
    wrap.innerHTML = state.ui.gridLayout === 'landscape' ? renderAllClassesGridFixed(state) : renderStackedDaysGrid(state);
  } else {
    wrap.innerHTML = renderPerClassGrid(state, state.ui.selectedClass);
  }

  renderLegend(state);
}

function renderLegend(state) {
  const el = document.getElementById('grid-legend');
  if (!el) return;
  if (!state.ui.useCodeMode) {
    el.innerHTML = '';
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');
  const items = state.teachers
    .filter((t) => t.max_hours_per_week > 0)
    .map(
      (t) => `
      <div class="flex items-center gap-2 text-xs px-2 py-1 rounded-lg border border-[#e1e5e8]">
        <span class="font-mono font-bold w-5 text-center" style="color:${t.color}">${teacherDisplayCode(t)}</span>
        <span class="truncate">${escapeHtml(t.name.split(',')[0])}</span>
      </div>`
    )
    .join('');
  el.innerHTML = `<div class="text-xs font-semibold text-[#6b7b7e] uppercase tracking-wide mb-2">Legenda Kode Guru</div><div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-1.5">${items}</div>`;
}

// ============================================================
// TAB 1: REKAPITULASI JAM MENGAJAR
// ============================================================
function computeTeacherWeeklyHours(state) {
  // teacherId -> { [day]: hours, total }
  const map = {};
  for (const day of Object.keys(state.schedule)) {
    for (const period of Object.keys(state.schedule[day])) {
      for (const className of Object.keys(state.schedule[day][period])) {
        const teacherId = state.schedule[day][period][className];
        if (teacherId == null) continue;
        if (!map[teacherId]) map[teacherId] = {};
        map[teacherId][day] = (map[teacherId][day] || 0) + 1;
      }
    }
  }
  return map;
}

function renderRecapTable(state) {
  const el = document.getElementById('recap-table-wrap');
  if (!el) return;
  const workingDays = state.settings.working_days || [];
  const hoursMap = computeTeacherWeeklyHours(state);

  let thead = `<tr><th>No</th><th style="text-align:left">Nama Guru</th>${workingDays.map((d) => `<th>${escapeHtml(d)}</th>`).join('')}<th>Total/Target</th><th>Status</th></tr>`;

  let body = '';
  const dayTotals = {};
  let grandTotal = 0;

  state.teachers
    .slice()
    .sort((a, b) => a.code - b.code)
    .forEach((t, idx) => {
      const used = hoursMap[t.id] || {};
      let rowTotal = 0;
      const cells = workingDays
        .map((day) => {
          const isPiket = state.piket[day] === t.id;
          const isOff = (t.unavailable_days || []).includes(day);
          const hrs = used[day] || 0;
          rowTotal += hrs;
          dayTotals[day] = (dayTotals[day] || 0) + hrs;
          if (isPiket && hrs === 0) return `<td class="cell-piket">PIKET</td>`;
          if (isOff) return `<td class="cell-off">OFF</td>`;
          return `<td>${hrs || '-'}</td>`;
        })
        .join('');

      grandTotal += rowTotal;

      let statusBadge;
      if (!(t.max_hours_per_week > 0)) {
        statusBadge = `<span class="badge-na px-2 py-0.5 rounded-full text-xs font-semibold">N/A</span>`;
      } else if (rowTotal === t.max_hours_per_week) {
        statusBadge = `<span class="badge-pas px-2 py-0.5 rounded-full text-xs font-semibold">Pas ✓</span>`;
      } else if (rowTotal < t.max_hours_per_week) {
        statusBadge = `<span class="badge-kurang px-2 py-0.5 rounded-full text-xs font-semibold">Kurang ${t.max_hours_per_week - rowTotal}</span>`;
      } else {
        statusBadge = `<span class="badge-lebih px-2 py-0.5 rounded-full text-xs font-semibold">Lebih ${rowTotal - t.max_hours_per_week}</span>`;
      }

      body += `<tr><td>${idx + 1}</td><td class="name-cell">${escapeHtml(t.name)}</td>${cells}<td class="font-mono">${rowTotal}/${t.max_hours_per_week}</td><td>${statusBadge}</td></tr>`;
    });

  const footerCells = workingDays.map((d) => `<th>${dayTotals[d] || 0}</th>`).join('');
  const footer = `<tr><th colspan="2">TOTAL</th>${footerCells}<th colspan="2">${grandTotal} JP</th></tr>`;

  el.innerHTML = `<table class="recap-table"><thead>${thead}</thead><tbody>${body}</tbody><tfoot>${footer}</tfoot></table>`;
}

// ============================================================
// TAB 2: DIAGNOSTICS PANEL
// ============================================================
function renderDiagnosticsPanel(diagnostics) {
  const el = document.getElementById('diagnostics-panel');
  if (!el) return;
  if (!diagnostics) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  const { errors, warnings } = diagnostics;
  if (errors.length === 0 && warnings.length === 0) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');

  const renderItem = (item, isError) => `
    <div class="flex gap-2.5 p-3 rounded-lg ${isError ? 'bg-red-50 border border-red-200' : 'bg-amber-50 border border-amber-200'}">
      <span class="material-symbols-rounded ${isError ? 'text-red-600' : 'text-amber-600'}" style="font-size:20px">${isError ? 'error' : 'warning'}</span>
      <div class="text-sm">
        <div class="font-medium ${isError ? 'text-red-800' : 'text-amber-800'}">${escapeHtml(item.message)}</div>
        ${item.suggestion ? `<div class="text-xs ${isError ? 'text-red-600' : 'text-amber-600'} mt-0.5">💡 ${escapeHtml(item.suggestion)}</div>` : ''}
      </div>
    </div>`;

  el.innerHTML = `
    <div class="flex items-center gap-2 mb-3">
      <span class="material-symbols-rounded text-[#001e2b]">troubleshoot</span>
      <h3 class="font-semibold text-[#001e2b]">Panel Diagnostik &amp; Saran</h3>
    </div>
    <div class="space-y-2">
      ${errors.map((e) => renderItem(e, true)).join('')}
      ${warnings.map((w) => renderItem(w, false)).join('')}
    </div>
  `;
}

function renderRatioCard(state) {
  const el = document.getElementById('ratio-card');
  if (!el) return;
  const workingDays = state.settings.working_days || [];
  const maxHoursPerDay = state.settings.max_hours_per_day || 10;
  const totalTarget = workingDays.length * maxHoursPerDay * state.classes.length;
  const totalCapacity = state.teachers.filter((t) => t.max_hours_per_week > 0).reduce((s, t) => s + t.max_hours_per_week, 0);
  const pct = totalTarget > 0 ? Math.round((totalCapacity / totalTarget) * 100) : 0;

  let badge;
  if (totalCapacity === totalTarget) {
    badge = `<span class="badge-pas px-3 py-1 rounded-full text-xs font-semibold">Pas (Siap Generate)</span>`;
  } else if (totalCapacity < totalTarget) {
    badge = `<span class="badge-kurang px-3 py-1 rounded-full text-xs font-semibold">Kurang (${totalTarget - totalCapacity} JP)</span>`;
  } else {
    badge = `<span class="badge-lebih px-3 py-1 rounded-full text-xs font-semibold">Lebih (${totalCapacity - totalTarget} JP)</span>`;
  }

  el.innerHTML = `
    <div class="flex items-center justify-between flex-wrap gap-3">
      <div>
        <div class="text-xs text-[#6b7b7e] uppercase tracking-wide font-medium">Rasio Jam Guru</div>
        <div class="text-2xl font-bold text-[#001e2b] mt-1">${totalCapacity} / ${totalTarget} JP <span class="text-base font-medium text-[#6b7b7e]">(${pct}%)</span></div>
      </div>
      ${badge}
    </div>
  `;
}

// ============================================================
// TAB 2: TABEL GURU
// ============================================================
function renderTeacherTable(state, filterText) {
  const el = document.getElementById('teacher-table-wrap');
  if (!el) return;
  const filter = (filterText || '').toLowerCase().trim();

  const rows = state.teachers
    .slice()
    .sort((a, b) => a.code - b.code)
    .filter((t) => !filter || t.name.toLowerCase().includes(filter) || (t.subject || '').toLowerCase().includes(filter))
    .map(
      (t) => `
      <tr class="border-b border-[#e1e5e8] hover:bg-[#f9fbfa]">
        <td class="px-3 py-2 text-center font-mono font-semibold">${t.code}</td>
        <td class="px-3 py-2">
          <div class="flex items-center gap-2">
            <span class="color-swatch" style="background:${t.color}"></span>
            <span class="font-medium">${escapeHtml(t.name)}</span>
          </div>
        </td>
        <td class="px-3 py-2 text-[#4b5a5d]">${escapeHtml(t.subject || '-')}</td>
        <td class="px-3 py-2 text-center font-mono">${t.max_hours_per_week}</td>
        <td class="px-3 py-2 text-center font-mono">${t.max_days_per_week}</td>
        <td class="px-3 py-2">
          <div class="flex flex-wrap gap-1 justify-center">
            ${(t.unavailable_days || []).map((d) => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-medium">${d.slice(0, 3)}</span>`).join('') || '<span class="text-xs text-[#9ca3af]">-</span>'}
          </div>
        </td>
        <td class="px-3 py-2">
          <div class="flex items-center justify-center gap-1">
            <button onclick="AppActions.openTeacherModal(${t.id})" class="p-1.5 rounded-lg hover:bg-[#e6f9ee] text-[#00684a]" title="Edit"><span class="material-symbols-rounded" style="font-size:18px">edit</span></button>
            <button onclick="AppActions.deleteTeacher(${t.id})" class="p-1.5 rounded-lg hover:bg-red-50 text-red-600" title="Hapus"><span class="material-symbols-rounded" style="font-size:18px">delete</span></button>
          </div>
        </td>
      </tr>`
    )
    .join('');

  el.innerHTML = `
    <table class="w-full text-sm">
      <thead>
        <tr class="bg-[#f1f5f4] text-[#4b5a5d] text-xs uppercase tracking-wide">
          <th class="px-3 py-2">Kode</th>
          <th class="px-3 py-2 text-left">Nama Guru</th>
          <th class="px-3 py-2 text-left">Mata Pelajaran</th>
          <th class="px-3 py-2">Maks/Minggu</th>
          <th class="px-3 py-2">Maks Hari</th>
          <th class="px-3 py-2">Hari Tidak Bisa</th>
          <th class="px-3 py-2">Aksi</th>
        </tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="7" class="text-center py-8 text-[#9ca3af]">Tidak ada guru ditemukan.</td></tr>`}</tbody>
    </table>
  `;
}

// ============================================================
// TAB 3: SWIPE KETERSEDIAAN
// ============================================================
function renderQuickNumberGrid(state) {
  const el = document.getElementById('swipe-quick-grid');
  if (!el) return;
  const sorted = state.teachers.slice().sort((a, b) => a.code - b.code);
  el.innerHTML = sorted
    .map(
      (t, idx) => `<button onclick="AppActions.swipeJumpTo(${idx})" class="w-9 h-9 rounded-lg text-xs font-mono font-semibold border ${idx === state.ui.swipeIndex ? 'bg-[#00ed64] border-[#00ed64] text-[#001e2b]' : 'border-[#e1e5e8] text-[#4b5a5d] hover:border-[#00ed64]'}">${t.code}</button>`
    )
    .join('');
}

function renderSwipeCard(state) {
  const stage = document.getElementById('swipe-card-stage');
  const counter = document.getElementById('swipe-counter');
  if (!stage) return;

  const sorted = state.teachers.slice().sort((a, b) => a.code - b.code);
  if (sorted.length === 0) {
    stage.innerHTML = `<div class="text-[#9ca3af]">Belum ada data guru.</div>`;
    return;
  }
  const idx = Math.max(0, Math.min(state.ui.swipeIndex, sorted.length - 1));
  const t = sorted[idx];
  const day = state.ui.swipeDay;
  const isUnavailable = (t.unavailable_days || []).includes(day);

  if (counter) counter.textContent = `Guru ${idx + 1} dari ${sorted.length}`;

  const dayOptions = (state.settings.working_days || [])
    .concat(['Sabtu'])
    .filter((v, i, a) => a.indexOf(v) === i)
    .map((d) => `<option value="${d}" ${d === day ? 'selected' : ''}>${d}</option>`)
    .join('');

  stage.innerHTML = `
    <div class="swipe-card" id="active-swipe-card">
      <div class="flex items-center justify-between mb-3">
        <span class="font-mono text-xs px-2 py-1 rounded-md bg-[#f1f5f4] font-bold">#${t.code}</span>
        <span class="color-swatch" style="background:${t.color}"></span>
      </div>
      <div class="text-lg font-bold text-[#001e2b]">${escapeHtml(t.name)}</div>
      <div class="text-sm text-[#6b7b7e] mt-0.5">${escapeHtml(t.subject || 'Tanpa mata pelajaran')}</div>

      <div class="mt-4">
        <label class="text-xs font-medium text-[#6b7b7e] uppercase tracking-wide">Ubah Status Hari</label>
        <select id="swipe-day-select" onchange="AppActions.swipeChangeDay(this.value)" class="mt-1 w-full border border-[#e1e5e8] rounded-lg px-2.5 py-1.5 text-sm">
          ${dayOptions}
        </select>
      </div>

      <div class="mt-3 flex flex-wrap gap-1.5">
        ${(state.settings.working_days || []).concat(['Sabtu']).filter((v, i, a) => a.indexOf(v) === i).map((d) => {
          const off = (t.unavailable_days || []).includes(d);
          return `<span class="text-[11px] px-2 py-1 rounded-full font-medium ${off ? 'bg-red-100 text-red-700' : 'bg-[#c3f0d2] text-[#00684a]'}">${d.slice(0, 3)} ${off ? '✗' : '✓'}</span>`;
        }).join('')}
      </div>

      <div class="mt-5 flex items-center justify-center gap-4">
        <button onclick="AppActions.swipeSetAvailability(false)" class="w-14 h-14 rounded-full border-2 border-red-300 text-red-500 hover:bg-red-50 flex items-center justify-center text-2xl font-bold">✗</button>
        <div class="text-xs text-[#9ca3af] text-center w-24">${day}<br>${isUnavailable ? 'Tidak Tersedia' : 'Tersedia'}</div>
        <button onclick="AppActions.swipeSetAvailability(true)" class="w-14 h-14 rounded-full border-2 border-green-300 text-green-500 hover:bg-green-50 flex items-center justify-center text-2xl font-bold">✓</button>
      </div>
    </div>
  `;
}

// ============================================================
// TAB 4: SETTINGS
// ============================================================
function renderSettingsDays(state) {
  const el = document.getElementById('settings-days');
  if (!el) return;
  const all = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  el.innerHTML = all
    .map((d) => {
      const checked = (state.settings.working_days || []).includes(d);
      return `
      <label class="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#e1e5e8] cursor-pointer hover:bg-[#f9fbfa]">
        <input type="checkbox" value="${d}" ${checked ? 'checked' : ''} onchange="AppActions.toggleWorkingDay('${d}', this.checked)" class="accent-[#00684a]">
        <span class="text-sm font-medium">${d}</span>
      </label>`;
    })
    .join('');
}

function renderSettingsClasses(state) {
  const el = document.getElementById('settings-classes');
  if (!el) return;
  el.innerHTML = state.classes
    .map(
      (c) => `
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f1f5f4] text-sm font-medium">
        ${escapeHtml(c)}
        <button onclick="AppActions.deleteClass('${escapeHtml(c).replace(/'/g, "\\'")}')" class="text-[#9ca3af] hover:text-red-600"><span class="material-symbols-rounded" style="font-size:16px">close</span></button>
      </span>`
    )
    .join('');
}

function renderPiketGrid(state) {
  const el = document.getElementById('piket-grid');
  if (!el) return;
  const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
  const options = state.teachers
    .slice()
    .sort((a, b) => a.code - b.code)
    .map((t) => `<option value="${t.id}">${t.code} — ${escapeHtml(t.name.split(',')[0])}</option>`)
    .join('');

  el.innerHTML = days
    .map((d) => {
      const current = state.piket[d];
      return `
      <div class="stat-card">
        <div class="text-xs font-semibold text-[#6b7b7e] uppercase tracking-wide mb-1.5">${d}</div>
        <select onchange="AppActions.setPiket('${d}', this.value)" class="w-full border border-[#e1e5e8] rounded-lg px-2 py-1.5 text-sm">
          <option value="">— Tidak ada —</option>
          ${options.replace(`value="${current}"`, `value="${current}" selected`)}
        </select>
      </div>`;
    })
    .join('');
}

function renderClassSelectOptions(state) {
  const el = document.getElementById('class-filter-select');
  if (!el) return;
  const current = state.ui.selectedClass;
  el.innerHTML =
    `<option value="__all__" ${current === '__all__' ? 'selected' : ''}>Semua Kelas</option>` +
    state.classes.map((c) => `<option value="${escapeHtml(c)}" ${current === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
}

// ============================================================
// TEACHER MODAL FORM POPULATE
// ============================================================
function populateTeacherModal(teacher) {
  const form = document.getElementById('teacher-form');
  form.reset();
  document.getElementById('teacher-modal-title').textContent = teacher ? 'Edit Guru' : 'Tambah Guru Baru';
  document.getElementById('form-teacher-id').value = teacher ? teacher.id : '';
  document.getElementById('form-teacher-name').value = teacher ? teacher.name : '';
  document.getElementById('form-teacher-code').value = teacher ? teacher.code : '';
  document.getElementById('form-teacher-subject-custom').value = teacher ? teacher.subject : '';
  document.getElementById('form-teacher-max-weekly').value = teacher ? teacher.max_hours_per_week : 18;
  document.getElementById('form-teacher-max-daily').value = teacher ? teacher.max_hours_per_day : 10;
  document.getElementById('form-teacher-max-days-weekly').value = teacher ? teacher.max_days_per_week : 5;

  const colorSelect = document.getElementById('form-teacher-color');
  colorSelect.value = teacher ? teacher.color : '#7b3ff2';

  document.querySelectorAll('#form-unavailable input[type=checkbox]').forEach((cb) => {
    cb.checked = teacher ? (teacher.unavailable_days || []).includes(cb.value) : false;
  });
}

window.MongoSchedUI = {
  PERIOD_ROWS,
  JUMAT_TIME_TABLE,
  NORMAL_TIME_TABLE,
  escapeHtml,
  getTeacherById,
  showToast,
  openModal,
  closeModal,
  renderSidebarStats,
  renderStatsCards,
  computeFillStats,
  renderMasterGrid,
  renderRecapTable,
  computeTeacherWeeklyHours,
  renderDiagnosticsPanel,
  renderRatioCard,
  renderTeacherTable,
  renderQuickNumberGrid,
  renderSwipeCard,
  renderSettingsDays,
  renderSettingsClasses,
  renderPiketGrid,
  renderClassSelectOptions,
  populateTeacherModal,
};
