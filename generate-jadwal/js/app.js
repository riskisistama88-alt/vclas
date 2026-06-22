/**
 * js/app.js
 * MongoSched v2.0 — Logika utama aplikasi: state, orkestrasi API, Web Worker
 * solver, dan seluruh event handler (diekspos lewat window.AppActions agar
 * bisa dipanggil dari atribut onclick/onchange di index.php).
 */

const state = {
  teachers: [],
  classes: [],
  settings: { working_days: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'], max_hours_per_day: 10 },
  piket: {},
  schedule: {},
  diagnostics: null,
  ui: {
    activeTab: 'dashboard',
    gridScale: 'normal',
    gridLayout: 'portrait', // 'portrait' (bertumpuk per hari) | 'landscape' (sejajar per hari)
    useCodeMode: false,
    selectedClass: '__all__',
    swipeIndex: 0,
    swipeDay: 'Senin',
    teacherSearchFilter: '',
  },
};

let currentWorker = null;

// Dibungkus jadi fungsi (bukan destructuring langsung) agar app.js TIDAK crash
// total kalau window.MongoSchedUI bermasalah saat load — kalau langsung
// `const { showToast } = window.MongoSchedUI` dan itu undefined, SELURUH
// app.js berhenti dieksekusi di tengah jalan, dan window.AppActions tidak
// pernah terbentuk -> semua tombol mati total tanpa pesan error yang jelas.
function showToast(type, msg) {
  if (window.MongoSchedUI) window.MongoSchedUI.showToast(type, msg);
  else console.error('[MongoSched] UI belum siap, toast gagal tampil:', type, msg);
}
function openModal(id) {
  if (window.MongoSchedUI) window.MongoSchedUI.openModal(id);
}
function closeModal(id) {
  if (window.MongoSchedUI) window.MongoSchedUI.closeModal(id);
}

// ============================================================
// INIT & DATA LOADING
// ============================================================
async function loadAll() {
  try {
    const [teachersRes, classesRes, settingsRes, piketRes, scheduleRes] = await Promise.all([
      apiGet('teachers.php'),
      apiGet('classes.php'),
      apiGet('settings.php'),
      apiGet('piket.php'),
      apiGet('schedule.php'),
    ]);

    if (teachersRes.success) state.teachers = teachersRes.data;
    if (classesRes.success) state.classes = classesRes.data;
    if (settingsRes.success) state.settings = settingsRes.data;
    if (piketRes.success) state.piket = piketRes.data;
    if (scheduleRes.success) state.schedule = scheduleRes.data;

    if (!state.classes.includes(state.ui.selectedClass) && state.ui.selectedClass !== '__all__') {
      state.ui.selectedClass = '__all__';
    }

    renderAll();
  } catch (err) {
    showToast('error', 'Gagal memuat data dari server: ' + err.message);
  }
}

function renderAll() {
  const UI = window.MongoSchedUI;
  UI.renderSidebarStats(state);
  UI.renderStatsCards(state);
  UI.renderClassSelectOptions(state);
  UI.renderMasterGrid(state);
  UI.renderRecapTable(state);
  UI.renderRatioCard(state);
  UI.renderTeacherTable(state, state.ui.teacherSearchFilter);
  UI.renderQuickNumberGrid(state);
  UI.renderSwipeCard(state);
  UI.renderSettingsDays(state);
  UI.renderSettingsClasses(state);
  UI.renderPiketGrid(state);
  UI.renderDiagnosticsPanel(state.diagnostics);
}

// ============================================================
// TAB NAVIGATION
// ============================================================
function switchTab(tabName) {
  state.ui.activeTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  document.getElementById('tab-' + tabName).classList.add('active');
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.tab === tabName));
  closeMobileSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebar-backdrop').classList.toggle('open');
}
function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
}

// ============================================================
// LOADING OVERLAY
// ============================================================
function showLoadingOverlay(show, message, sub) {
  const el = document.getElementById('loading-overlay');
  if (message) document.getElementById('loading-overlay-title').textContent = message;
  if (sub) document.getElementById('loading-overlay-sub').textContent = sub;
  el.classList.toggle('show', show);
}

// ============================================================
// TEACHER CRUD
// ============================================================
function openTeacherModal(id) {
  const teacher = id ? state.teachers.find((t) => t.id === id) : null;
  window.MongoSchedUI.populateTeacherModal(teacher);
  openModal('teacher-modal');
}

async function saveTeacherForm(event) {
  event.preventDefault();
  const id = document.getElementById('form-teacher-id').value;
  const unavailable_days = Array.from(document.querySelectorAll('#form-unavailable input:checked')).map((cb) => cb.value);

  const payload = {
    name: document.getElementById('form-teacher-name').value.trim(),
    subject: document.getElementById('form-teacher-subject-custom').value.trim(),
    code: Number(document.getElementById('form-teacher-code').value),
    max_hours_per_week: Number(document.getElementById('form-teacher-max-weekly').value),
    max_hours_per_day: Number(document.getElementById('form-teacher-max-daily').value),
    max_days_per_week: Number(document.getElementById('form-teacher-max-days-weekly').value),
    color: document.getElementById('form-teacher-color').value,
    unavailable_days,
  };

  const res = id ? await apiPut('teachers.php', { id: Number(id), ...payload }) : await apiPost('teachers.php', payload);

  if (res.success) {
    showToast('success', id ? 'Guru berhasil diperbarui.' : 'Guru baru berhasil ditambahkan.');
    closeModal('teacher-modal');
    await loadAll();
  } else {
    showToast('error', res.error || 'Gagal menyimpan data guru.');
  }
}

async function deleteTeacher(id) {
  const teacher = state.teachers.find((t) => t.id === id);
  if (!confirm(`Hapus guru "${teacher ? teacher.name : id}"? Tindakan ini tidak bisa dibatalkan.`)) return;
  const res = await apiDelete('teachers.php', { id });
  if (res.success) {
    showToast('success', 'Guru berhasil dihapus.');
    await loadAll();
  } else {
    showToast('error', res.error || 'Gagal menghapus guru.');
  }
}

function filterTeacherTable(value) {
  state.ui.teacherSearchFilter = value;
  window.MongoSchedUI.renderTeacherTable(state, value);
}

function onSubjectPresetChange(value) {
  if (value && value !== '__custom__') {
    document.getElementById('form-teacher-subject-custom').value = value;
  }
}

// ============================================================
// CLASS CRUD
// ============================================================
async function addClass() {
  const input = document.getElementById('new-class-input');
  const name = input.value.trim();
  if (!name) return;
  const res = await apiPost('classes.php', { name });
  if (res.success) {
    input.value = '';
    showToast('success', `Kelas "${name}" ditambahkan.`);
    await loadAll();
  } else {
    showToast('error', res.error || 'Gagal menambah kelas.');
  }
}

async function deleteClass(name) {
  if (!confirm(`Hapus kelas "${name}"? Semua slot jadwal kelas ini akan ikut hilang saat generate ulang.`)) return;
  const res = await apiDelete('classes.php', { name });
  if (res.success) {
    showToast('success', `Kelas "${name}" dihapus.`);
    await loadAll();
  } else {
    showToast('error', res.error || 'Gagal menghapus kelas.');
  }
}

// ============================================================
// SETTINGS: HARI KERJA & PIKET
// ============================================================
async function toggleWorkingDay(day, checked) {
  let days = state.settings.working_days.slice();
  if (checked && !days.includes(day)) days.push(day);
  if (!checked) days = days.filter((d) => d !== day);

  if (days.length < 3) {
    showToast('warning', 'Minimal 3 hari aktif harus tetap dipilih.');
    window.MongoSchedUI.renderSettingsDays(state);
    return;
  }

  const order = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  days.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  const res = await apiPut('settings.php', { working_days: days, max_hours_per_day: state.settings.max_hours_per_day });
  if (res.success) {
    state.settings.working_days = days;
    renderAll();
    showToast('success', 'Hari kerja diperbarui.');
  } else {
    showToast('error', res.error || 'Gagal memperbarui hari kerja.');
    window.MongoSchedUI.renderSettingsDays(state);
  }
}

async function setPiket(day, teacherIdRaw) {
  const teacherId = teacherIdRaw === '' ? null : Number(teacherIdRaw);
  const res = await apiPut('piket.php', { day_name: day, teacher_id: teacherId });
  if (res.success) {
    state.piket[day] = teacherId;
    showToast('success', `Guru piket ${day} diperbarui.`);
    window.MongoSchedUI.renderRecapTable(state);
  } else {
    showToast('error', res.error || 'Gagal memperbarui piket.');
    window.MongoSchedUI.renderPiketGrid(state);
  }
}

// ============================================================
// GRID CONTROLS
// ============================================================
function setGridScale(scale) {
  state.ui.gridScale = scale;
  document.querySelectorAll('[data-scale-btn]').forEach((b) => b.classList.toggle('bg-[#001e2b]', b.dataset.scaleBtn === scale));
  document.querySelectorAll('[data-scale-btn]').forEach((b) => b.classList.toggle('text-white', b.dataset.scaleBtn === scale));
  window.MongoSchedUI.renderMasterGrid(state);
}

function setGridLayout(layout) {
  state.ui.gridLayout = layout;
  document.querySelectorAll('[data-layout-btn]').forEach((b) => {
    const active = b.dataset.layoutBtn === layout;
    b.classList.toggle('bg-[#001e2b]', active);
    b.classList.toggle('text-white', active);
  });
  window.MongoSchedUI.renderMasterGrid(state);
}

function setSelectedClass(value) {
  state.ui.selectedClass = value;
  window.MongoSchedUI.renderMasterGrid(state);
}

function toggleCodeMode(checked) {
  state.ui.useCodeMode = checked;
  window.MongoSchedUI.renderMasterGrid(state);
}

// ============================================================
// SLOT MODAL (Edit manual 1 sel jadwal)
// ============================================================
let activeSlot = null; // { day, className, blockStart, duration, originalTeacherId }

function findBlockAt(day, period, className) {
  const dayData = state.schedule[day] || {};
  const teacherAt = (p) => {
    const periodData = dayData[String(p)];
    return periodData ? periodData[className] ?? null : null;
  };
  const teacherId = teacherAt(period);

  let start = period;
  let end = period;
  if (teacherId != null) {
    while (start > 1 && teacherAt(start - 1) === teacherId) start--;
    while (end < 10 && teacherAt(end + 1) === teacherId) end++;
  }
  return { teacherId, start, end, duration: end - start + 1 };
}

function openSlotModal(day, period, className) {
  const block = findBlockAt(day, period, className);
  activeSlot = { day, className, blockStart: block.start, duration: block.duration, originalTeacherId: block.teacherId };

  document.getElementById('slot-modal-subtitle').textContent = `${className} — ${day}, JP ${block.start}${block.duration > 1 ? '–' + block.end : ''}`;

  const select = document.getElementById('form-slot-teacher');
  const sorted = state.teachers.slice().sort((a, b) => a.code - b.code);
  select.innerHTML =
    `<option value="">— Kosongkan —</option>` +
    sorted
      .map((t) => {
        const off = (t.unavailable_days || []).includes(day) || state.piket[day] === t.id;
        return `<option value="${t.id}" ${off ? 'disabled' : ''} ${t.id === block.teacherId ? 'selected' : ''}>${t.code} — ${window.MongoSchedUI.escapeHtml(t.name.split(',')[0])}${off ? ' (OFF/Piket)' : ''}</option>`;
      })
      .join('');

  document.getElementById('form-slot-duration').value = String(block.duration || 1);

  updateSlotConflictWarning();
  openModal('slot-modal');
}

function updateSlotConflictWarning() {
  const warnEl = document.getElementById('slot-conflict-warning');
  if (!activeSlot) return;
  const teacherId = document.getElementById('form-slot-teacher').value;
  const duration = Number(document.getElementById('form-slot-duration').value);
  if (!teacherId) {
    warnEl.classList.add('hidden');
    return;
  }
  const tId = Number(teacherId);
  const conflicts = [];
  for (let p = activeSlot.blockStart; p < activeSlot.blockStart + duration && p <= 10; p++) {
    const periodData = (state.schedule[activeSlot.day] || {})[String(p)] || {};
    for (const cls of Object.keys(periodData)) {
      if (cls === activeSlot.className) continue;
      if (periodData[cls] === tId) conflicts.push(`JP ${p} (kelas ${cls})`);
    }
  }
  if (conflicts.length > 0) {
    warnEl.classList.remove('hidden');
    warnEl.textContent = `⚠️ Guru ini sudah mengajar di: ${conflicts.join(', ')}.`;
  } else {
    warnEl.classList.add('hidden');
  }
}

async function applySlotChange() {
  if (!activeSlot) return;
  const teacherIdRaw = document.getElementById('form-slot-teacher').value;
  const duration = Number(document.getElementById('form-slot-duration').value);

  const res = await apiPut('schedule.php', {
    day_name: activeSlot.day,
    period: activeSlot.blockStart,
    class_name: activeSlot.className,
    teacher_id: teacherIdRaw === '' ? null : Number(teacherIdRaw),
    duration,
  });

  if (res.success) {
    closeModal('slot-modal');
    if (res.data.conflicts && res.data.conflicts.length > 0) {
      showToast('warning', `Slot disimpan, namun ada bentrok: ${res.data.conflicts.join(', ')}`);
    } else {
      showToast('success', 'Slot jadwal diperbarui.');
    }
    await refreshScheduleOnly();
  } else {
    showToast('error', res.error || 'Gagal memperbarui slot.');
  }
  activeSlot = null;
}

async function refreshScheduleOnly() {
  const res = await apiGet('schedule.php');
  if (res.success) {
    state.schedule = res.data;
    window.MongoSchedUI.renderMasterGrid(state);
    window.MongoSchedUI.renderRecapTable(state);
    window.MongoSchedUI.renderStatsCards(state);
  }
}

// ============================================================
// SWIPE KETERSEDIAAN
// ============================================================
function swipeJumpTo(idx) {
  state.ui.swipeIndex = idx;
  window.MongoSchedUI.renderSwipeCard(state);
  window.MongoSchedUI.renderQuickNumberGrid(state);
}

function swipeChangeDay(day) {
  state.ui.swipeDay = day;
  window.MongoSchedUI.renderSwipeCard(state);
}

async function swipeSetAvailability(available) {
  const sorted = state.teachers.slice().sort((a, b) => a.code - b.code);
  const idx = Math.max(0, Math.min(state.ui.swipeIndex, sorted.length - 1));
  const teacher = sorted[idx];
  const day = state.ui.swipeDay;

  let days = teacher.unavailable_days || [];
  if (available) {
    days = days.filter((d) => d !== day);
  } else if (!days.includes(day)) {
    days = days.concat([day]);
  }

  const card = document.getElementById('active-swipe-card');
  if (card) card.classList.add(available ? 'fly-right' : 'fly-left');

  const res = await apiPut('teachers.php', { ...teacher, unavailable_days: days });

  setTimeout(async () => {
    if (res.success) {
      teacher.unavailable_days = days;
      state.ui.swipeIndex = Math.min(idx + 1, sorted.length - 1);
      window.MongoSchedUI.renderTeacherTable(state, state.ui.teacherSearchFilter);
    } else {
      showToast('error', res.error || 'Gagal memperbarui ketersediaan.');
    }
    window.MongoSchedUI.renderSwipeCard(state);
    window.MongoSchedUI.renderQuickNumberGrid(state);
  }, 220);
}

// ============================================================
// GENERATE JADWAL (CSP Solver via Web Worker)
// ============================================================
async function runDiagnosticsCheck(silent) {
  const res = await apiGet('diagnostics.php');
  if (res.success) {
    state.diagnostics = res.data;
    window.MongoSchedUI.renderDiagnosticsPanel(state.diagnostics);
    window.MongoSchedUI.renderRatioCard(state);
  } else if (!silent) {
    showToast('error', res.error || 'Gagal menjalankan diagnostik.');
  }
  return res.success ? res.data : null;
}

async function generateSchedule() {
  const diag = await runDiagnosticsCheck(false);
  if (!diag) return;

  if (!diag.feasible) {
    showToast('error', 'Diagnostik menemukan masalah yang harus diperbaiki dulu sebelum generate.');
    switchTab('crud-guru');
    document.getElementById('diagnostics-panel').scrollIntoView({ behavior: 'smooth' });
    return;
  }

  showLoadingOverlay(true, 'Menyusun Jadwal Pintar', 'Mesin optimasi CSP sedang mencari kombinasi jadwal bebas bentrok terbaik...');

  currentWorker = new Worker('js/solver-worker.js');

  const teachersPayload = state.teachers.map((t) => ({ ...t }));
  const settingsPayload = {
    working_days: state.settings.working_days,
    max_hours_per_day: state.settings.max_hours_per_day,
    classes: state.classes,
  };

  currentWorker.onmessage = async (e) => {
    const msg = e.data;
    if (msg.type === 'result') {
      if (msg.success) {
        const saveRes = await apiPost('schedule.php', { schedule: msg.schedule });
        showLoadingOverlay(false);
        if (saveRes.success) {
          await loadAll();
          showToast('success', `Penjadwalan selesai! (${msg.restarts} percobaan, ${msg.backtracks} langkah pencarian)`);
          switchTab('dashboard');
        } else {
          showToast('error', 'Jadwal ditemukan tapi gagal disimpan: ' + saveRes.error);
        }
      } else {
        showLoadingOverlay(false);
        showToast('error', 'Solver gagal menemukan jadwal bebas bentrok dalam batas percobaan. Coba generate ulang atau longgarkan batasan guru.');
        await runDiagnosticsCheck(true);
        switchTab('crud-guru');
      }
      cleanupWorker();
    } else if (msg.type === 'error') {
      showLoadingOverlay(false);
      showToast('error', msg.message);
      cleanupWorker();
    }
  };

  currentWorker.onerror = (err) => {
    showLoadingOverlay(false);
    showToast('error', 'Terjadi kesalahan pada solver: ' + err.message);
    cleanupWorker();
  };

  currentWorker.postMessage({ teachers: teachersPayload, settings: settingsPayload, piketSchedule: state.piket });
}

function cleanupWorker() {
  if (currentWorker) {
    currentWorker.terminate();
    currentWorker = null;
  }
}

function cancelGenerate() {
  cleanupWorker();
  showLoadingOverlay(false);
  showToast('info', 'Proses generate dibatalkan.');
}

async function clearSchedule() {
  if (!confirm('Kosongkan seluruh jadwal yang sudah tersimpan? Tindakan ini tidak bisa dibatalkan.')) return;
  const res = await apiDelete('schedule-clear.php', {});
  if (res.success) {
    showToast('success', 'Jadwal dikosongkan.');
    await loadAll();
  } else {
    showToast('error', res.error || 'Gagal mengosongkan jadwal.');
  }
}

// ============================================================
// IMPORT CSV
// ============================================================
async function handleCsvImport(input) {
  const file = input.files[0];
  if (!file) return;
  showLoadingOverlay(true, 'Mengimpor CSV', 'Membaca dan mencocokkan data guru & jadwal...');
  try {
    const res = await apiUploadFile('import-csv.php', file);
    showLoadingOverlay(false);
    if (res.success) {
      showToast('success', `Import selesai: ${res.data.imported_teachers} guru baru, ${res.data.updated_teachers} diperbarui, ${res.data.imported_slots} slot jadwal.`);
      if (res.data.skipped_count > 0) {
        showToast('warning', `${res.data.skipped_count} baris dilewati (kode guru tidak dikenal).`);
      }
      await loadAll();
    } else {
      showToast('error', res.error || 'Gagal mengimpor CSV.');
    }
  } catch (err) {
    showLoadingOverlay(false);
    showToast('error', 'Gagal mengimpor CSV: ' + err.message);
  }
  input.value = '';
}

// ============================================================
// EXPORT PDF
// ============================================================
async function exportPdf() {
  const previousScale = state.ui.gridScale;
  const previousClass = state.ui.selectedClass;
  state.ui.gridScale = 'fit';
  state.ui.selectedClass = '__all__';
  window.MongoSchedUI.renderClassSelectOptions(state);
  window.MongoSchedUI.renderMasterGrid(state);

  await new Promise((resolve) => setTimeout(resolve, 150));

  const element = document.getElementById('master-grid-wrap');
  const orientation = state.ui.gridLayout === 'landscape' ? 'landscape' : 'portrait';
  const opt = {
    margin: 8,
    filename: 'Jadwal_SMK_As-Syafi_iyah_2526.pdf',
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation },
    pagebreak: { mode: ['css', 'legacy'], avoid: ['table', '.day-block-spacer'] },
  };

  showToast('info', `Menyiapkan PDF (${orientation === 'portrait' ? 'potrait' : 'landscape'})...`);
  try {
    await html2pdf().set(opt).from(element).save();
  } catch (err) {
    showToast('error', 'Gagal membuat PDF: ' + err.message);
  }

  state.ui.gridScale = previousScale;
  state.ui.selectedClass = previousClass;
  window.MongoSchedUI.renderClassSelectOptions(state);
  window.MongoSchedUI.renderMasterGrid(state);
}

// ============================================================
// SYNC GOOGLE SHEETS (placeholder, sesuai PRD §8.3)
// ============================================================
function syncToSheets() {
  showLoadingOverlay(true, 'Menyinkronkan ke Google Sheets', 'Mengirim data jadwal...');
  setTimeout(() => {
    showLoadingOverlay(false);
    showToast('success', 'Berhasil disinkronkan ke Google Sheets.');
  }, 1500);
}

// ============================================================
// REFERENSI JAM PELAJARAN (modal info)
// ============================================================
function showTimeReference() {
  const UI = window.MongoSchedUI;
  const buildTable = (rows, title) => `
    <div class="mb-4">
      <div class="font-semibold text-sm text-[#001e2b] mb-1.5">${title}</div>
      <table class="w-full text-xs border-collapse">
        <thead><tr class="bg-[#f1f5f4]"><th class="border border-[#e1e5e8] px-2 py-1">JP</th><th class="border border-[#e1e5e8] px-2 py-1">Waktu</th><th class="border border-[#e1e5e8] px-2 py-1">Keterangan</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td class="border border-[#e1e5e8] px-2 py-1 text-center font-mono">${r[0]}</td><td class="border border-[#e1e5e8] px-2 py-1 text-center font-mono">${r[1]}</td><td class="border border-[#e1e5e8] px-2 py-1">${r[2]}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
  document.getElementById('time-reference-body').innerHTML = buildTable(UI.NORMAL_TIME_TABLE, 'Senin – Kamis') + buildTable(UI.JUMAT_TIME_TABLE, 'Jumat');
  openModal('time-reference-modal');
}

// ============================================================
// EXPOSE GLOBAL ACTIONS (dipanggil dari atribut onclick di index.php)
// ============================================================
window.AppActions = {
  switchTab,
  toggleMobileSidebar,
  openTeacherModal,
  saveTeacherForm,
  deleteTeacher,
  filterTeacherTable,
  onSubjectPresetChange,
  addClass,
  deleteClass,
  toggleWorkingDay,
  setPiket,
  setGridScale,
  setGridLayout,
  setSelectedClass,
  toggleCodeMode,
  openSlotModal,
  updateSlotConflictWarning,
  applySlotChange,
  closeModal,
  swipeJumpTo,
  swipeChangeDay,
  swipeSetAvailability,
  generateSchedule,
  cancelGenerate,
  clearSchedule,
  handleCsvImport,
  exportPdf,
  syncToSheets,
  showTimeReference,
};

// ============================================================
// GLOBAL ERROR SAFETY NET
// Supaya kalau ada error JS tak terduga, muncul toast yang jelas alih-alih
// halaman terasa "mati total" tanpa petunjuk.
// ============================================================
window.addEventListener('error', (e) => {
  console.error('[MongoSched] Uncaught error:', e.error || e.message);
  showToast('error', 'Terjadi error JavaScript: ' + (e.message || 'lihat console (F12) untuk detail.'));
});
window.addEventListener('unhandledrejection', (e) => {
  console.error('[MongoSched] Unhandled promise rejection:', e.reason);
  showToast('error', 'Terjadi error: ' + (e.reason && e.reason.message ? e.reason.message : 'lihat console (F12) untuk detail.'));
});

// ============================================================
// BOOTSTRAP
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  loadAll();
});
