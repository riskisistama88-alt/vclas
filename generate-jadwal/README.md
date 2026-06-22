# MongoSched v2.0 — Generator Jadwal Pelajaran SMK

Generator jadwal pelajaran otomatis untuk SMK As-Syafi'iyah, dibangun dengan
**PHP Native + MySQL** (backend) dan **HTML/JavaScript/TailwindCSS** (frontend),
memakai algoritma **CSP Backtracking + MRV + LCV + Randomized Restarts** yang
berjalan di **Web Worker** sisi klien.

Aplikasi ini dibangun mengikuti PRD `MongoSched v2.0` secara menyeluruh —
seluruh 8 endpoint API, skema database 7 tabel, algoritma solver dengan 9
constraint, dan 4 tab UI (Dashboard, Kelola Guru, Swipe Ketersediaan,
Konfigurasi Mesin) sudah diimplementasikan dan diuji.

---

## 1. Instalasi

### Prasyarat
- **Laragon** (atau XAMPP/WAMP) dengan **PHP 8.x** + **MySQL/MariaDB**
- Web server **Apache** dengan ekstensi PHP `pdo_mysql` aktif

### Langkah Setup
1. Salin seluruh folder `generate-jadwal/` ke direktori web server, misal:
   `D:\laragon\www\generate-jadwal\`
2. Buat database dengan menjalankan `sql/schema.sql` (sudah termasuk seed
   data 26 guru, 12 kelas, dan settings default):
   ```bash
   mysql -u root < sql/schema.sql
   ```
   atau import lewat phpMyAdmin/HeidiSQL.
3. Jika kredensial MySQL Anda berbeda dari default (`root` tanpa password),
   sesuaikan di `config/database.php`.
4. Buka di browser: `http://localhost/generate-jadwal/`

Tidak ada langkah `npm install` atau build — semua library frontend (Tailwind,
html2pdf.js, Google Fonts, Material Symbols) dimuat lewat CDN, dan backend
murni PHP native (tanpa Composer/framework) sesuai PRD.

---

## 2. Struktur Folder

Mengikuti persis struktur pada PRD §2.1:

```
generate-jadwal/
├── index.php                 # Halaman utama (SPA satu halaman)
├── config/
│   ├── database.php          # Koneksi PDO MySQL
│   └── helpers.php           # [tambahan] respond()/fail()/getJsonBody() bersama
├── api/
│   ├── teachers.php          # CRUD Guru
│   ├── classes.php           # CRUD Kelas
│   ├── settings.php          # GET & UPDATE settings
│   ├── piket.php             # GET & UPDATE piket
│   ├── schedule.php          # GET/POST/PUT jadwal
│   ├── schedule-clear.php    # DELETE — kosongkan jadwal
│   ├── import-csv.php        # Import CSV
│   └── diagnostics.php       # Analisis kelayakan
├── js/
│   ├── api-client.js         # Helper fetch AJAX
│   ├── solver-core.js        # [tambahan] inti algoritma CSP (dipakai worker & bisa di-test di Node)
│   ├── solver-worker.js      # Web Worker pembungkus solver-core.js
│   ├── ui.js                 # Semua fungsi rendering DOM
│   └── app.js                # State, orkestrasi API, event handler
├── css/
│   └── style.css             # Design tokens & styling kustom
├── sql/
│   └── schema.sql            # Skema + seed data
└── exports/                  # (folder placeholder, ekspor PDF dilakukan di sisi klien)
```

---

## 3. Yang Sudah Diuji

Karena lingkungan pengembangan ini punya akses MySQL + PHP CLI, **seluruh
backend benar-benar dijalankan dan diuji**, bukan hanya ditulis:

- ✅ Skema `schema.sql` di-load ke MariaDB sungguhan — 26 guru, 12 kelas,
  total kapasitas 600 JP cocok dengan total target 600 JP.
- ✅ Ke-8 endpoint API diuji lewat `curl` sungguhan (GET/POST/PUT/DELETE):
  tambah/edit/hapus guru (termasuk validasi kode duplikat → 422), tambah/hapus
  kelas (termasuk validasi maks 12 & min 2), update hari kerja, update piket,
  **generate jadwal lengkap (600 slot) tersimpan & terbaca dengan benar**,
  edit 1 slot manual (termasuk pemotongan blok lama yang lebih panjang),
  kosongkan jadwal, deteksi infeasibilitas oleh diagnostics, dan import CSV.
- ✅ Algoritma solver (`js/solver-core.js`) diuji terpisah di Node.js dengan
  data seed asli (26 guru, 12 kelas): **10/10 percobaan berhasil** menyusun
  600 slot tanpa pelanggaran constraint apa pun (divalidasi ulang per-slot
  terhadap C1, C2, C4, C6, C7, C8, C9), dengan waktu rata-rata ~3.6 detik
  (maks ~18 detik) di Node — di browser modern via Web Worker biasanya lebih
  cepat. Lihat §5 untuk detail tuning performa.
- ✅ Seluruh file JS & PHP lolos lint (`node --check`, `php -l`).
- ✅ Setiap `id` DOM yang dirujuk JS dicocokkan ke `index.php`, setiap
  `AppActions.*`/`MongoSchedUI.*` yang dipanggil dicocokkan ke definisinya —
  tidak ada referensi yang hilang.

Yang **tidak** bisa diuji di lingkungan ini: rendering visual sungguhan di
browser (sandbox ini tidak memiliki akses ke Chromium/Playwright karena
pembatasan jaringan). Markup & CSS sudah ditulis cermat mengikuti design
token di PRD §7.1, tapi sebaiknya Anda cek tampilannya di browser asli
setelah deploy dan beri tahu saya bila ada yang perlu disesuaikan.

---

## 4. Keputusan Desain & Asumsi (bagian yang ambigu di PRD)

PRD ini sangat detail, tapi ada beberapa titik yang perlu keputusan teknis
eksplisit karena tidak dirinci sepenuhnya:

1. **Identitas guru di data jadwal**: `schedule_entries.teacher_id` dan
   payload solver memakai **`id` (primary key)**, bukan `code`. Ini konsisten
   dengan foreign key `schedule_entries.teacher_id → teachers.id` di skema
   PRD §3.2, dan lebih aman terhadap `ON DELETE SET NULL`.

2. **Baris grid "Semua Kelas" vs jam Jumat yang berbeda**: PRD menyebutkan
   istirahat disisipkan "setelah JP3 (Sen-Kam) / JP4 (Jumat)" — tapi satu
   tabel gabungan tidak bisa punya dua posisi baris istirahat berbeda untuk
   hari yang berbeda secara bersamaan. Solusi yang dipakai: baris grid
   gabungan disusun **berdasarkan nomor JP (0–10) yang seragam**, dengan 2
   baris istirahat pada posisi tetap (setelah JP3, setelah JP7). Jam pasti
   hari Jumat (yang sedikit berbeda) tetap ditampilkan lengkap & akurat lewat
   tombol **"Lihat Jadwal Waktu"** di Dashboard (lihat §6 PRD, ditampilkan
   verbatim). Konten pelajaran per JP tidak terpengaruh keputusan ini.

3. **Constraint tambahan `max_days_per_week`**: field ini ada di skema guru
   tapi tidak disebut eksplisit di C1–C9. Solver tetap menghormatinya sebagai
   batas tambahan (guru tidak akan dijadwalkan di lebih banyak hari berbeda
   daripada `max_days_per_week`-nya).

4. **Performa solver**: MRV penuh (scan ulang seluruh ~230 blok di setiap
   node pencarian) yang dideskripsikan literal di PRD §5.5 ternyata terlalu
   lambat untuk data 26 guru × 12 kelas × 5 hari (60–170+ detik, kadang gagal
   konvergen). Solusi: pool guru layak per (hari, kelas) dihitung sekali di
   awal (bukan re-scan tiap node), dan urutan blok memakai **MRV statis**
   (diurutkan sekali per restart berdasarkan ukuran pool, bukan dihitung
   ulang tiap langkah) + FFD untuk blok seri. Hasilnya **70–500× lebih
   cepat** dengan tingkat keberhasilan tinggi pada data seed asli, tanpa
   mengubah definisi constraint C1–C9 sama sekali.

5. **Tidak ada sistem login**: PRD tidak mendefinisikan alur autentikasi.
   Aplikasi ini murni alat admin tanpa halaman login. **Untuk pemakaian
   produksi**, disarankan menambahkan proteksi (misal HTTP Basic Auth lewat
   `.htaccess`, atau auth sederhana) di depan `index.php` dan folder `api/`.

6. **Sinkronisasi Google Sheets** (PRD §8.3) diimplementasikan sebagai
   placeholder murni (toast sukses setelah jeda 1.5 detik), persis seperti
   diminta — belum ada integrasi Sheets API sungguhan.

---

## 5. Catatan Performa Solver

Hasil pengujian di Node.js (server tanpa GUI, performa serupa/lebih lambat
dari browser modern) dengan data seed PRD asli (kapasitas guru == kebutuhan
total slot persis 600 JP, alias *zero slack* — skenario paling ketat):

| Percobaan | Hasil | Waktu |
|---|---|---|
| 10x run baseline | 10/10 sukses, 0 pelanggaran constraint | rata-rata 3.6s, maks 10.1s |
| 15x run tambahan | 15/15 sukses | 0.1s – 18.4s |

Jika Anda menambahkan banyak hari berhalangan/piket sekaligus pada data yang
sudah *zero slack* (total kapasitas == total kebutuhan persis), solver bisa
gagal — ini **bukan bug**, melainkan konsekuensi matematis: ruang solusi
valid menjadi sangat sempit. Panel **Diagnostik** di Tab 2 akan membantu
mendeteksi sebagian besar skenario tidak layak ini sebelum Anda generate,
tapi karena diagnostik PRD §4.8 memang hanya heuristik agregat (bukan
pembuktian kelayakan penuh), kadang solver masih bisa gagal walau diagnostik
"feasible". Solusinya: generate ulang (tiap percobaan memakai urutan acak
baru), atau beri sedikit kelonggaran (misalnya turunkan 1–2 JP target
mingguan salah satu guru) agar tidak persis pas tanpa toleransi.

---

## 6. Kredensial Default

Tidak ada login. Koneksi database default: host `localhost`, user `root`,
password kosong, database `mongosched` — sesuaikan di `config/database.php`
bila environment Anda berbeda.
