-- ============================================================
-- MongoSched v2.0 — Skema Database MySQL
-- SMK As-Syafi'iyah — Generator Jadwal Pelajaran
-- ============================================================

CREATE DATABASE IF NOT EXISTS mongosched
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mongosched;

-- ============================================================
-- TABLE: teachers
-- ============================================================
DROP TABLE IF EXISTS schedule_entries;
DROP TABLE IF EXISTS schedules;
DROP TABLE IF EXISTS piket_schedule;
DROP TABLE IF EXISTS teacher_unavailable_days;
DROP TABLE IF EXISTS classes;
DROP TABLE IF EXISTS settings;
DROP TABLE IF EXISTS teachers;

CREATE TABLE teachers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code INT NOT NULL UNIQUE COMMENT 'Nomor urut kode guru (1-99)',
  name VARCHAR(100) NOT NULL COMMENT 'Nama lengkap guru',
  subject VARCHAR(150) DEFAULT '' COMMENT 'Mata pelajaran utama',
  max_hours_per_week INT NOT NULL DEFAULT 18 COMMENT 'Target alokasi jam mengajar per minggu',
  max_hours_per_day INT NOT NULL DEFAULT 4 COMMENT 'Maks jam mengajar per hari',
  max_days_per_week INT NOT NULL DEFAULT 5 COMMENT 'Maks hari mengajar per minggu',
  color VARCHAR(7) NOT NULL DEFAULT '#7b3ff2' COMMENT 'Warna HEX untuk visual tag',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: teacher_unavailable_days
-- ============================================================
CREATE TABLE teacher_unavailable_days (
  id INT AUTO_INCREMENT PRIMARY KEY,
  teacher_id INT NOT NULL,
  day_name ENUM('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu') NOT NULL,
  UNIQUE KEY unique_teacher_day (teacher_id, day_name),
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: classes
-- ============================================================
CREATE TABLE classes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE COMMENT 'Nama kelas, misal: X AKL, XI RPL',
  sort_order INT NOT NULL DEFAULT 0 COMMENT 'Urutan tampilan',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: settings (key-value store)
-- ============================================================
CREATE TABLE settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(50) NOT NULL UNIQUE,
  setting_value TEXT NOT NULL
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: piket_schedule
-- ============================================================
CREATE TABLE piket_schedule (
  id INT AUTO_INCREMENT PRIMARY KEY,
  day_name ENUM('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu') NOT NULL UNIQUE,
  teacher_id INT DEFAULT NULL,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: schedules (versi/snapshot)
-- ============================================================
CREATE TABLE schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) DEFAULT 'Jadwal Utama',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  total_filled_slots INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: schedule_entries
-- ============================================================
CREATE TABLE schedule_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  schedule_id INT NOT NULL,
  day_name ENUM('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu') NOT NULL,
  period INT NOT NULL COMMENT 'Jam ke-1 s/d Jam ke-10',
  class_name VARCHAR(50) NOT NULL,
  teacher_id INT DEFAULT NULL COMMENT 'NULL = slot kosong',
  UNIQUE KEY unique_slot (schedule_id, day_name, period, class_name),
  FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- SEED DATA: 26 Guru SMK As-Syafi'iyah
-- ============================================================
INSERT INTO teachers (code, name, subject, max_hours_per_week, max_hours_per_day, max_days_per_week, color) VALUES
(1,  'Endah Kusuma DA, S.Pd',          '',                                    0,  4,  5, '#7b3ff2'),
(2,  'M. Rahmansyah S.Pd',             'Produktif MP',                        26, 10, 5, '#3d4f9f'),
(3,  'Devy Arintika M.Pd',             'Bahasa Indonesia',                    25, 10, 5, '#f06bb8'),
(4,  'Zaenal Arifin, SE., M.Pd',       'Produk Kreatif dan Kewirausahaan',    30, 10, 5, '#fa6e39'),
(5,  'Drs. Moh. Shiddik MA',           'Pend. Agama Islam, Al-Quran Tajwid',  30, 10, 5, '#00a35c'),
(6,  'M. Rizky Pangestu, S.Pd',        'Bahasa Inggris',                      24, 10, 5, '#fa6e39'),
(7,  'Reza Pahlevi S.Pd',              'BP/BK',                               0,  4,  5, '#fa6e39'),
(8,  'Nur''Aida, S.Pd',                'Matematika / IPAS',                   34, 10, 5, '#7b3ff2'),
(9,  'Muzakir, SE',                    'Produktif AKL',                       24, 10, 5, '#00a35c'),
(10, 'Rusmini, S.Pd',                  'BP/ BK',                              0,  4,  5, '#3d4f9f'),
(11, 'Masruroh Ellysa, S.Pd',          'Produktif MP',                        30, 10, 5, '#3d4f9f'),
(12, 'Tri Maryani, S.Pd',              'BP/ BK',                              0,  4,  5, '#3d4f9f'),
(13, 'Indria Puspa Maulida, S.Pd',     'Produktif AKL',                       28, 10, 5, '#f06bb8'),
(14, 'Yuliana, S.Pd',                  'Produktif AKL, PKK, Seni rupa',       30, 10, 5, '#00a35c'),
(15, 'Rizqi Renaldi',                  'Bahasa Indonesia, PP',                35, 10, 5, '#fa6e39'),
(16, 'Devy Yuneoarti S.Pd',            'Matematika / IPAS',                   34, 10, 5, '#3d4f9f'),
(17, 'A. Halwani S.Pd',                'Pend. Agama Islam, Al-Quran Tajwid',  30, 10, 5, '#7b3ff2'),
(18, 'Sari Jubaedah S.Pd',             'Sejarah, PP',                         20, 10, 5, '#fa6e39'),
(19, 'Alya Varadhita S.Li',            'Bahasa Inggris',                      32, 10, 5, '#f06bb8'),
(20, 'Gadis Tapana Bela',              'Produktif RPL/ PPLG',                 20, 10, 5, '#3d4f9f'),
(21, 'Riski Sistama S.Kom',            'Produktif RPL/ PPLG',                 30, 10, 5, '#3d4f9f'),
(22, 'Afina Lailan S,Pd',              'Produktif MP',                        36, 10, 5, '#00a35c'),
(23, 'Taufik Ihsan Maulana S.Pd',      'Produktif RPL/ PPLG',                 30, 10, 5, '#3d4f9f'),
(24, 'Siti Zahra Maulida S.Pd',        'Produktif MP',                        16, 10, 5, '#00a35c'),
(25, 'M. Bintang Tegar',               'PJOK',                                20, 10, 5, '#fa6e39'),
(26, 'EKSKUL TAHSIN',                  'Keagamaan & Tahfidz',                 16, 10, 5, '#fa6e39');

-- ============================================================
-- SEED DATA: 12 Kelas
-- ============================================================
INSERT INTO classes (name, sort_order) VALUES
('X AKL',    1),
('X PPLG',   2),
('X MPLB 1', 3),
('X MPLB 2', 4),
('XI AK',    5),
('XI RPL',   6),
('XI MP 1',  7),
('XI MP 2',  8),
('XII AK',   9),
('XII RPL',  10),
('XII MP 1', 11),
('XII MP 2', 12);

-- ============================================================
-- SEED DATA: Settings Default
-- ============================================================
INSERT INTO settings (setting_key, setting_value) VALUES
('working_days',      '["Senin","Selasa","Rabu","Kamis","Jumat"]'),
('max_hours_per_day', '10');

-- ============================================================
-- SEED DATA: Piket Schedule (kosong default)
-- ============================================================
INSERT INTO piket_schedule (day_name, teacher_id) VALUES
('Senin',  NULL),
('Selasa', NULL),
('Rabu',   NULL),
('Kamis',  NULL),
('Jumat',  NULL),
('Sabtu',  NULL);

-- ============================================================
-- SEED DATA: Default Active Schedule (kosong)
-- ============================================================
INSERT INTO schedules (name, is_active, total_filled_slots) VALUES
('Jadwal Utama', 1, 0);
