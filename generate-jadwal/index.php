<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>MongoSched — Generator Jadwal SMK As-Syafi'iyah</title>

<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Source+Code+Pro:wght@500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200">

<script src="https://cdn.tailwindcss.com"></script>
<script>
  tailwind.config = {
    theme: {
      extend: {
        colors: {
          brandGreen: '#00ed64',
          brandGreenDark: '#00684a',
          brandGreenMid: '#00a35c',
          brandGreenSoft: '#c3f0d2',
          brandTealDeep: '#001e2b',
          brandTeal: '#003d4f',
          accentPurple: '#7b3ff2',
          accentOrange: '#fa6e39',
          accentPink: '#f06bb8',
          accentBlue: '#3d4f9f',
          surface: '#f9fbfa',
          hairline: '#e1e5e8',
          hairlineDark: '#1c2d38',
        },
        fontFamily: {
          sans: ['Inter', 'system-ui', 'sans-serif'],
          mono: ['Source Code Pro', 'monospace'],
        },
      },
    },
  };
</script>

<link rel="stylesheet" href="css/style.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
</head>
<body class="text-[#1c2d38]">

<div id="sidebar-backdrop" onclick="AppActions.toggleMobileSidebar()"></div>

<div class="flex min-h-screen">
  <!-- ============ SIDEBAR ============ -->
  <aside id="sidebar" class="w-[280px] flex-shrink-0 flex flex-col">
    <div class="px-5 py-5 border-b border-[#1c2d38]">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-lg bg-brandGreen flex items-center justify-center">
          <span class="material-symbols-rounded text-brandTealDeep" style="font-size:22px">calendar_month</span>
        </div>
        <div>
          <div class="text-white font-bold text-base leading-tight">MongoSched</div>
          <div class="text-[#7d9097] text-[11px]">SMK As-Syafi'iyah</div>
        </div>
      </div>
    </div>

    <div id="sidebar-stats" class="px-5 py-4 border-b border-[#1c2d38]"></div>

    <nav class="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      <div class="nav-item active" data-tab="dashboard" onclick="AppActions.switchTab('dashboard')">
        <span class="material-symbols-rounded">grid_view</span> Dashboard &amp; Jadwal
      </div>
      <div class="nav-item" data-tab="crud-guru" onclick="AppActions.switchTab('crud-guru')">
        <span class="material-symbols-rounded">manage_accounts</span> Kelola Database Guru
      </div>
      <div class="nav-item" data-tab="swipe-guru" onclick="AppActions.switchTab('swipe-guru')">
        <span class="material-symbols-rounded">swipe</span> Swipe Ketersediaan
      </div>
      <div class="nav-item" data-tab="settings" onclick="AppActions.switchTab('settings')">
        <span class="material-symbols-rounded">tune</span> Konfigurasi Mesin
      </div>
    </nav>

    <div class="px-5 py-4 border-t border-[#1c2d38] text-[11px] text-[#5f7378]">
      MongoSched v2.0 &middot; PHP Native + MySQL
    </div>
  </aside>

  <!-- ============ MAIN ============ -->
  <div class="flex-1 min-w-0 flex flex-col">
    <!-- TOPBAR -->
    <header id="topbar" class="h-16 flex-shrink-0 sticky top-0 z-30 bg-white border-b border-hairline flex items-center justify-between px-4 lg:px-6 gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <button onclick="AppActions.toggleMobileSidebar()" class="lg:hidden p-2 rounded-lg hover:bg-[#f1f5f4]">
          <span class="material-symbols-rounded">menu</span>
        </button>
        <h1 class="font-semibold text-[#001e2b] truncate">Generator Jadwal Pelajaran</h1>
      </div>
      <div class="flex items-center gap-2 flex-shrink-0">
        <label class="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline text-sm font-medium cursor-pointer hover:bg-[#f9fbfa]">
          <span class="material-symbols-rounded" style="font-size:18px">upload_file</span> CSV
          <input type="file" accept=".csv" class="hidden" onchange="AppActions.handleCsvImport(this)">
        </label>
        <button onclick="AppActions.exportPdf()" class="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline text-sm font-medium hover:bg-[#f9fbfa]">
          <span class="material-symbols-rounded" style="font-size:18px">picture_as_pdf</span> PDF
        </button>
        <button onclick="AppActions.syncToSheets()" class="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-hairline text-sm font-medium hover:bg-[#f9fbfa]">
          <span class="material-symbols-rounded" style="font-size:18px">sync</span> Sync
        </button>
        <button onclick="AppActions.generateSchedule()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brandGreen text-brandTealDeep text-sm font-semibold hover:brightness-95">
          <span class="material-symbols-rounded" style="font-size:18px">bolt</span> Generate Jadwal
        </button>
      </div>
    </header>

    <main class="flex-1 p-4 lg:p-6 space-y-5 max-w-[1600px] w-full mx-auto">

      <!-- ===================== TAB 1: DASHBOARD ===================== -->
      <section id="tab-dashboard" class="tab-panel active space-y-5">

        <div class="rounded-xl bg-brandTealDeep border border-brandGreen/30 px-4 py-3 flex flex-wrap items-center gap-3">
          <span class="material-symbols-rounded text-brandGreen">psychology</span>
          <p class="text-sm text-[#cdd9da] flex-1 min-w-[200px]">Mesin penjadwalan menyusun blok pelajaran berurutan (2–4 JP) secara otomatis bebas bentrok untuk seluruh guru &amp; kelas.</p>
          <span class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/10 text-brandGreenSoft">1 JP = 40 Menit</span>
          <span class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/10 text-brandGreenSoft">2x Istirahat</span>
          <button onclick="AppActions.showTimeReference()" class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/10 text-white hover:bg-white/20">Lihat Jadwal Waktu</button>
        </div>

        <div id="stats-cards" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"></div>

        <div class="bg-white border border-hairline rounded-xl p-4">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 class="font-semibold text-[#001e2b]">Master Grid Jadwal Pelajaran</h2>
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="AppActions.clearSchedule()" class="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100">Kosongkan Jadwal</button>

              <div class="flex items-center rounded-lg border border-hairline overflow-hidden text-xs font-semibold">
                <button data-layout-btn="portrait" onclick="AppActions.setGridLayout('portrait')" class="px-2.5 py-1.5 bg-[#001e2b] text-white" title="Tiap hari jadi blok terpisah, cocok untuk cetak potrait">Potrait</button>
                <button data-layout-btn="landscape" onclick="AppActions.setGridLayout('landscape')" class="px-2.5 py-1.5 hover:bg-[#f1f5f4]" title="Semua hari sejajar dalam 1 tabel lebar, cocok untuk cetak landscape">Landscape</button>
              </div>

              <div class="flex items-center rounded-lg border border-hairline overflow-hidden text-xs font-semibold">
                <button data-scale-btn="fit" onclick="AppActions.setGridScale('fit')" class="px-2.5 py-1.5 hover:bg-[#f1f5f4]">Fit</button>
                <button data-scale-btn="normal" onclick="AppActions.setGridScale('normal')" class="px-2.5 py-1.5 bg-[#001e2b] text-white">Normal</button>
                <button data-scale-btn="lebar" onclick="AppActions.setGridScale('lebar')" class="px-2.5 py-1.5 hover:bg-[#f1f5f4]">Lebar</button>
              </div>

              <label class="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-hairline cursor-pointer">
                <input type="checkbox" onchange="AppActions.toggleCodeMode(this.checked)" class="accent-brandGreenMid"> Kode Angka
              </label>

              <select id="class-filter-select" onchange="AppActions.setSelectedClass(this.value)" class="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-hairline"></select>
            </div>
          </div>

          <div id="master-grid-wrap" class="grid-jadwal-wrap grid-scale-normal" style="max-height: 560px;"></div>
          <div id="grid-legend" class="mt-3 hidden"></div>
        </div>

        <div class="bg-white border border-hairline rounded-xl p-4">
          <h2 class="font-semibold text-[#001e2b] mb-4">Rekapitulasi Jam Mengajar Guru</h2>
          <div id="recap-table-wrap" class="overflow-x-auto"></div>
        </div>
      </section>

      <!-- ===================== TAB 2: CRUD GURU ===================== -->
      <section id="tab-crud-guru" class="tab-panel space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-lg font-semibold text-[#001e2b]">Kelola Database Guru</h2>
          <button onclick="AppActions.openTeacherModal(null)" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brandGreenDark text-white text-sm font-semibold hover:brightness-110">
            <span class="material-symbols-rounded" style="font-size:18px">person_add</span> Tambah Guru Baru
          </button>
        </div>

        <div id="ratio-card" class="bg-white border border-hairline rounded-xl p-4"></div>

        <div id="diagnostics-panel" class="bg-white border border-hairline rounded-xl p-4 hidden"></div>

        <div class="bg-white border border-hairline rounded-xl p-4">
          <input type="text" placeholder="Cari nama guru atau mata pelajaran..." oninput="AppActions.filterTeacherTable(this.value)"
                 class="w-full mb-3 px-3.5 py-2 rounded-lg border border-hairline text-sm">
          <div id="teacher-table-wrap" class="overflow-x-auto"></div>
        </div>
      </section>

      <!-- ===================== TAB 3: SWIPE KETERSEDIAAN ===================== -->
      <section id="tab-swipe-guru" class="tab-panel space-y-5">
        <div>
          <h2 class="text-lg font-semibold text-[#001e2b]">Swipe Hari Ketersediaan</h2>
          <p class="text-sm text-[#6b7b7e] mt-1">Geser/tekan <span class="font-semibold text-red-500">✗ kiri</span> jika guru tidak tersedia, atau <span class="font-semibold text-green-500">✓ kanan</span> jika tersedia pada hari terpilih.</p>
        </div>

        <div class="bg-white border border-hairline rounded-xl p-4">
          <div class="text-xs font-semibold text-[#6b7b7e] uppercase tracking-wide mb-2">Loncat ke Guru</div>
          <div id="swipe-quick-grid" class="flex flex-wrap gap-1.5"></div>
        </div>

        <div class="bg-white border border-hairline rounded-xl p-6">
          <div id="swipe-card-stage" class="swipe-card-stage"></div>
          <div id="swipe-counter" class="text-center text-sm font-medium text-[#6b7b7e] mt-2"></div>
        </div>
      </section>

      <!-- ===================== TAB 4: KONFIGURASI MESIN ===================== -->
      <section id="tab-settings" class="tab-panel space-y-5">
        <h2 class="text-lg font-semibold text-[#001e2b]">Konfigurasi Mesin</h2>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <!-- Panel kiri -->
          <div class="bg-white border border-hairline rounded-xl p-4 space-y-5">
            <div>
              <h3 class="font-semibold text-[#001e2b] mb-2.5">Hari Aktif Sekolah</h3>
              <div id="settings-days" class="grid grid-cols-2 sm:grid-cols-3 gap-2"></div>
              <p class="text-xs text-[#9ca3af] mt-2">Minimal 3 hari aktif harus dipilih.</p>
            </div>
            <div>
              <h3 class="font-semibold text-[#001e2b] mb-2.5">Jam Pelajaran / Hari</h3>
              <input type="range" min="2" max="10" value="10" disabled class="w-full accent-brandGreenMid opacity-60">
              <p class="text-xs text-[#9ca3af] mt-1">10 JP/hari (tetap)</p>
            </div>
            <div>
              <h3 class="font-semibold text-[#001e2b] mb-2.5">Daftar Kelas</h3>
              <div id="settings-classes" class="flex flex-wrap gap-2 mb-3"></div>
              <div class="flex gap-2">
                <input id="new-class-input" type="text" placeholder="Nama kelas baru, mis: XIII RPL" class="flex-1 px-3 py-2 rounded-lg border border-hairline text-sm">
                <button onclick="AppActions.addClass()" class="px-3 py-2 rounded-lg bg-brandGreenDark text-white text-sm font-semibold">Tambah</button>
              </div>
            </div>
          </div>

          <!-- Panel kanan -->
          <div class="bg-white border border-hairline rounded-xl p-4 space-y-4">
            <h3 class="font-semibold text-[#001e2b]">Mesin Heuristik &amp; Algoritma</h3>
            <div class="text-sm bg-[#f1f5f4] rounded-lg p-3 font-mono text-[#4b5a5d]">Block-CSP Backtracking (2JP, 3JP &amp; 4JP Blocks)<br>MRV + LCV + Randomized Restarts</div>
            <p class="text-sm text-[#6b7b7e]">Jalankan generator untuk menyusun ulang seluruh jadwal mengikuti batasan guru, kelas, hari aktif, dan piket saat ini.</p>
            <div class="flex gap-2">
              <button onclick="AppActions.generateSchedule()" class="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-brandGreen text-brandTealDeep text-sm font-semibold hover:brightness-95">
                <span class="material-symbols-rounded" style="font-size:18px">bolt</span> Generate Ulang Jadwal
              </button>
              <button onclick="AppActions.clearSchedule()" class="px-4 py-2.5 rounded-lg border border-hairline text-sm font-semibold hover:bg-[#f9fbfa]">Reset</button>
            </div>
          </div>
        </div>

        <div class="bg-white border border-hairline rounded-xl p-4">
          <h3 class="font-semibold text-[#001e2b] mb-1">Jadwal Guru Piket Mingguan</h3>
          <p class="text-xs text-[#9ca3af] mb-3">Guru piket tidak akan dijadwalkan mengajar pada hari tersebut.</p>
          <div id="piket-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"></div>
        </div>
      </section>

    </main>
  </div>
</div>

<!-- ============ MODAL: TAMBAH/EDIT GURU ============ -->
<div id="teacher-modal" class="modal-backdrop">
  <div class="modal-box">
    <form id="teacher-form" onsubmit="AppActions.saveTeacherForm(event)">
      <input type="hidden" id="form-teacher-id">
      <div class="flex items-center justify-between px-5 py-4 border-b border-hairline">
        <h3 id="teacher-modal-title" class="font-semibold text-[#001e2b]">Tambah Guru Baru</h3>
        <button type="button" onclick="AppActions.closeModal('teacher-modal')" class="p-1.5 rounded-lg hover:bg-[#f1f5f4]"><span class="material-symbols-rounded">close</span></button>
      </div>
      <div class="px-5 py-4 space-y-3.5 max-h-[60vh] overflow-y-auto">
        <div>
          <label class="text-xs font-medium text-[#6b7b7e]">Nama Guru Lengkap</label>
          <input id="form-teacher-name" type="text" required minlength="3" class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
        </div>
        <div>
          <label class="text-xs font-medium text-[#6b7b7e]">Mata Pelajaran (pilih cepat)</label>
          <select onchange="AppActions.onSubjectPresetChange(this.value)" class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
            <option value="">— pilih —</option>
            <option value="Bahasa Inggris / Umum">Bahasa Inggris / Umum</option>
            <option value="Bahasa Inggris">Bahasa Inggris</option>
            <option value="Bahasa Indonesia">Bahasa Indonesia</option>
            <option value="Matematika Dasar">Matematika Dasar</option>
            <option value="Pendidikan Agama Islam">Pendidikan Agama Islam</option>
            <option value="Agama / Al-Quran">Agama / Al-Quran</option>
            <option value="Keagamaan & Tahfidz">Keagamaan &amp; Tahfidz</option>
            <option value="Informatika / IT">Informatika / IT</option>
            <option value="IPAS / Ekonomi">IPAS / Ekonomi</option>
            <option value="Sejarah / Seni">Sejarah / Seni</option>
            <option value="Sejarah / PP">Sejarah / PP</option>
            <option value="Pendidikan Pancasila">Pendidikan Pancasila</option>
            <option value="Pendidikan Jasmani">Pendidikan Jasmani</option>
            <option value="PJOK">PJOK</option>
            <option value="Bimbingan Konseling">Bimbingan Konseling</option>
            <option value="Produk Kreatif & PKK">Produk Kreatif &amp; PKK</option>
            <option value="Produktif MP">Produktif MP</option>
            <option value="Produktif AKL">Produktif AKL</option>
            <option value="Produktif RPL">Produktif RPL</option>
            <option value="Produktif RPL/PPLG">Produktif RPL/PPLG</option>
            <option value="__custom__">-- Tulis Custom --</option>
          </select>
          <input id="form-teacher-subject-custom" type="text" placeholder="Mata pelajaran (bisa diketik bebas)" class="mt-2 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-medium text-[#6b7b7e]">Warna Tag Visual</label>
            <select id="form-teacher-color" class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
              <option value="#7b3ff2">Ungu — Matematika/Sains</option>
              <option value="#fa6e39">Orange — Seni/Penjas</option>
              <option value="#f06bb8">Pink — Bahasa/Sastra</option>
              <option value="#3d4f9f">Biru — Teknologi/Agama</option>
              <option value="#00a35c">Hijau — Sosial/Budaya</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-medium text-[#6b7b7e]">Nomor Urut Guru (Kode)</label>
            <input id="form-teacher-code" type="number" min="1" max="99" required class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="text-xs font-medium text-[#6b7b7e]">Maks/Minggu (JP)</label>
            <input id="form-teacher-max-weekly" type="number" min="0" max="40" required class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
          </div>
          <div>
            <label class="text-xs font-medium text-[#6b7b7e]">Maks Jam/Hari</label>
            <input id="form-teacher-max-daily" type="number" min="2" max="10" required class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
          </div>
          <div>
            <label class="text-xs font-medium text-[#6b7b7e]">Maks Hari/Minggu</label>
            <input id="form-teacher-max-days-weekly" type="number" min="1" max="6" required class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
          </div>
        </div>
        <div>
          <label class="text-xs font-medium text-[#6b7b7e]">Hari Berhalangan</label>
          <div id="form-unavailable" class="flex flex-wrap gap-2 mt-1.5">
            <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline text-xs cursor-pointer"><input type="checkbox" value="Senin"> Senin</label>
            <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline text-xs cursor-pointer"><input type="checkbox" value="Selasa"> Selasa</label>
            <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline text-xs cursor-pointer"><input type="checkbox" value="Rabu"> Rabu</label>
            <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline text-xs cursor-pointer"><input type="checkbox" value="Kamis"> Kamis</label>
            <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline text-xs cursor-pointer"><input type="checkbox" value="Jumat"> Jumat</label>
            <label class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline text-xs cursor-pointer"><input type="checkbox" value="Sabtu"> Sabtu</label>
          </div>
        </div>
      </div>
      <div class="px-5 py-4 border-t border-hairline flex justify-end gap-2">
        <button type="button" onclick="AppActions.closeModal('teacher-modal')" class="px-4 py-2 rounded-lg border border-hairline text-sm font-semibold">Batal</button>
        <button type="submit" class="px-4 py-2 rounded-lg bg-brandGreenDark text-white text-sm font-semibold">Simpan</button>
      </div>
    </form>
  </div>
</div>

<!-- ============ MODAL: MODIFIKASI SLOT JADWAL ============ -->
<div id="slot-modal" class="modal-backdrop">
  <div class="modal-box" style="max-width:420px;">
    <div class="flex items-center justify-between px-5 py-4 border-b border-hairline">
      <h3 class="font-semibold text-[#001e2b]">Edit Slot Jadwal</h3>
      <button type="button" onclick="AppActions.closeModal('slot-modal')" class="p-1.5 rounded-lg hover:bg-[#f1f5f4]"><span class="material-symbols-rounded">close</span></button>
    </div>
    <div class="px-5 py-4 space-y-3.5">
      <p id="slot-modal-subtitle" class="text-sm text-[#6b7b7e] font-medium"></p>
      <div>
        <label class="text-xs font-medium text-[#6b7b7e]">Guru</label>
        <select id="form-slot-teacher" onchange="AppActions.updateSlotConflictWarning()" class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm"></select>
      </div>
      <div>
        <label class="text-xs font-medium text-[#6b7b7e]">Durasi Pelajaran</label>
        <select id="form-slot-duration" onchange="AppActions.updateSlotConflictWarning()" class="mt-1 w-full px-3 py-2 rounded-lg border border-hairline text-sm">
          <option value="1">1 JP</option>
          <option value="2">2 JP</option>
          <option value="3">3 JP</option>
          <option value="4">4 JP</option>
        </select>
      </div>
      <div id="slot-conflict-warning" class="hidden text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5"></div>
    </div>
    <div class="px-5 py-4 border-t border-hairline flex justify-end gap-2">
      <button type="button" onclick="AppActions.closeModal('slot-modal')" class="px-4 py-2 rounded-lg border border-hairline text-sm font-semibold">Batal</button>
      <button type="button" onclick="AppActions.applySlotChange()" class="px-4 py-2 rounded-lg bg-brandGreenDark text-white text-sm font-semibold">Terapkan Perubahan</button>
    </div>
  </div>
</div>

<!-- ============ MODAL: REFERENSI JAM PELAJARAN ============ -->
<div id="time-reference-modal" class="modal-backdrop">
  <div class="modal-box">
    <div class="flex items-center justify-between px-5 py-4 border-b border-hairline">
      <h3 class="font-semibold text-[#001e2b]">Jadwal Waktu Pelajaran</h3>
      <button type="button" onclick="AppActions.closeModal('time-reference-modal')" class="p-1.5 rounded-lg hover:bg-[#f1f5f4]"><span class="material-symbols-rounded">close</span></button>
    </div>
    <div id="time-reference-body" class="px-5 py-4 max-h-[70vh] overflow-y-auto"></div>
  </div>
</div>

<!-- ============ LOADING OVERLAY ============ -->
<div id="loading-overlay">
  <div class="w-16 h-16 rounded-full border-4 border-white/20 border-t-brandGreen animate-spin mb-5"></div>
  <span class="material-symbols-rounded text-brandGreen animate-pulse" style="font-size:34px; margin-top:-72px; margin-bottom:38px;">psychology</span>
  <h3 id="loading-overlay-title" class="text-lg font-semibold">Menyusun Jadwal Pintar</h3>
  <p id="loading-overlay-sub" class="text-sm text-[#9fb3b8] mt-1 max-w-sm px-4 text-center">Mesin optimasi CSP sedang mencari kombinasi jadwal bebas bentrok terbaik...</p>
  <button onclick="AppActions.cancelGenerate()" class="no-print mt-6 px-4 py-2 rounded-lg border border-white/30 text-sm font-semibold hover:bg-white/10">Batalkan Proses</button>
</div>

<!-- ============ TOASTS ============ -->
<div id="toast-container"></div>

<script src="js/api-client.js"></script>
<script src="js/ui.js"></script>
<script src="js/app.js"></script>
</body>
</html>
