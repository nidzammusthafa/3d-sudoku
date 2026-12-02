# **Dokumen Desain & Aturan Permainan Sudoku (GDD & Target KPI)**

**Versi Dokumen:** 1.0  
**Target Platform:** Mobile (Android & iOS) / Web  
**Model Monetisasi:** Freemium Hybrid (Rewarded Ads, Interstitial ringan, dan In-App Purchase)  
Tujuan Dokumen: Menjadi acuan komprehensif bagi tim produk, desainer game, dan engineer dalam membangun aplikasi permainan Sudoku—mencakup aturan inti, struktur level kesulitan, mekanika pendukung, hingga target Key Performance Indicators (KPI) aplikasi.

# **1\. Ringkasan Produk & Core Game Loop**

Aplikasi Sudoku ini dirancang sebagai permainan logika klasik dengan pengalaman pengguna modern yang ramah pemula sekaligus menantang bagi pemain berpengalaman.

**Alur Inti Permainan (Core Game Loop):**

* **Pemilihan Mode/Level:** Pemain memilih tingkat kesulitan (Pemula hingga Master) atau Tantangan Harian (Daily Challenge).  
* **Pemecahan Puzzle:** Pemain mengisi sel kosong menggunakan logika deduksi, catatan kandidat (Pencil Marks), dan fitur bantu bila diperlukan.  
* **Penyelesaian & Umpan Balik:** Pemain menyelesaikan papan, mendapatkan skor, statistik waktu, dan tambahan streak harian.  
* **Progresi & Retensi:** Pemain membuka pencapaian (achievements), mengoleksi trofi bulanan, naik peringkat di papan skor, atau melanjutkan ke level lebih tinggi.

# **2\. Aturan Permainan & Mekanika Inti**

## **2.1 Struktur Papan (Grid 9×9)**

* Papan permainan terdiri dari **81 sel** yang tersusun dalam matriks **9×9**.  
* Matriks terbagi menjadi:  
  * **9 Baris (Rows):** Garis horizontal dari atas ke bawah (Baris 1–9).  
  * **9 Kolom (Columns):** Garis vertikal dari kiri ke kanan (Kolom 1–9).  
  * **9 Sub-Kotak 3×3 (Boxes/Regions):** Blok persegi 3×3 yang dibatasi garis tebal.  
* Di awal permainan, sejumlah sel sudah terisi angka petunjuk awal (**Givens/Clues**) yang bersifat terkunci dan tidak dapat diubah oleh pemain.

## **2.2 Tiga Aturan Dasar (Fundamental Rules)**

Setiap sel kosong harus diisi angka **1 hingga 9** dengan memenuhi tiga syarat mutlak:

1. **Aturan Baris:** Setiap baris harus memuat angka 1–9 tepat satu kali tanpa ada angka kembar.  
2. **Aturan Kolom:** Setiap kolom harus memuat angka 1–9 tepat satu kali tanpa ada angka kembar.  
3. **Aturan Sub-Kotak 3×3:** Setiap blok 3×3 harus memuat angka 1–9 tepat satu kali tanpa ada angka kembar.

## **2.3 Standar Validitas Puzzle (Aturan Generator)**

Agar permainan adil dan berkualitas tinggi, setiap papan yang dihasilkan sistem harus memenuhi kriteria berikut:

* **Solusi Tunggal (Unique Solution):** Setiap puzzle wajib hanya memiliki tepat satu jawaban akhir yang benar. Generator harus memverifikasi keunikan solusi menggunakan algoritma solver (seperti Backtracking atau Algorithm X / Dancing Links).  
* **Dapat Diselesaikan Secara Logis (Logic-Solvable):** Pemain harus dapat menyelesaikan puzzle menggunakan penalaran deduktif tanpa terpaksa menebak (trial-and-error).  
* **Batas Minimum Petunjuk:** Secara matematis, jumlah petunjuk awal minimum untuk papan 9×9 bersolusi tunggal adalah **17 angka**.  
* **Simetri Visual (Opsional tapi Direkomendasikan):** Penempatan petunjuk awal sebaiknya simetris (rotasional 180 derajat) agar papan tampak estetis dan profesional.

## **2.4 Kondisi Menang, Kalah, dan Sistem Kesalahan**

* **Kondisi Menang (Win Condition):** Seluruh 81 sel terisi angka 1–9 dan seluruh baris, kolom, serta sub-kotak 3×3 bebas dari konflik.  
* **Sistem Batas Kesalahan (Mistake System):**  
  * **Mode Standar:** Pemain memiliki batas maksimal **3 kesalahan (3 Strikes)**. Jika mencapai 3 kesalahan, permainan berhenti (Game Over), namun pemain dapat memilih opsi **Second Chance** (menonton Rewarded Ad atau memakai item Revive) untuk melanjutkan permainan.  
  * **Mode Klasik / Zen (Pengaturan Opsional):** Tanpa batas kesalahan dan tanpa pengecekan otomatis, ditujukan bagi pemain puritan yang ingin menguji kemampuannya secara penuh.

## **2.5 Mekanika Pendukung (Quality-of-Life Features)**

Untuk meningkatkan kenyamanan bermain di perangkat layar sentuh, fitur berikut wajib tersedia:

* **Catatan Kandidat (Notes / Pencil Marks):** Memungkinkan pemain menuliskan beberapa angka kandidat kecil di dalam satu sel kosong. Disertai fitur **Auto-Remove Notes** yang otomatis menghapus angka kandidat dari baris, kolom, dan blok terkait saat angka final diisikan.  
* **Undo & Erase:** Riwayat pembatalan langkah (Undo) tanpa batas serta tombol hapus isi sel (Erase).  
* **Smart Hint (Petunjuk Cerdas):** Tidak sekadar mengisi satu sel secara acak, melainkan menyorot sel target beserta area logika terkait dan memberikan penjelasan singkat tekniknya (misalnya: *"Angka 7 hanya dapat ditempatkan di sel ini pada Blok 5 — Hidden Single"*).  
* **Sorotan Visual (Visual Highlighting):**  
  * Menyorot baris, kolom, dan blok 3×3 dari sel yang sedang dipilih.  
  * Menyorot seluruh sel lain di papan yang memiliki angka sama dengan sel terpilih.  
  * Menandai konflik secara real-time dengan warna merah jika ada angka duplikat (dapat diatur aktif/nonaktif).  
* **Numpad Cerdas:** Menampilkan sisa angka yang belum terpasang (misal angka 4 tersisa 2 lagi) dan menonaktifkan/menyembunyikan tombol angka jika sudah lengkap 9 buah di papan.  
* **Fast Input / Number-First Mode:** Pemain dapat mengunci satu angka di numpad lalu mengetuk beberapa sel berturut-turut untuk mempercepat pengisian.

## **2.6 Sistem Penilaian (Scoring System)**

Skor dihitung secara dinamis untuk mendorong akurasi dan kecepatan:

* **Poin Per Sel Benar:** Poin dasar (misal 50 poin) dikalikan faktor pengali level kesulitan (1x untuk Pemula hingga 4x untuk Master).  
* **Bonus Combo / Streak:** Pengisian benar beruntun tanpa kesalahan memberikan pengali tambahan bertahap (hingga 2x).  
* **Bonus Waktu (Time Bonus):** Tambahan poin jika menyelesaikan papan di bawah target durasi level tersebut.  
* **Bonus Tanpa Kesalahan & Tanpa Hint:** Tambahan \+20% total skor untuk penyelesaian sempurna (Perfect Clear).

# **3\. Desain Level & Kurva Kesulitan**

## **3.1 Prinsip Penentuan Tingkat Kesulitan**

Kesulitan sebuah puzzle Sudoku **tidak boleh hanya ditentukan oleh jumlah angka petunjuk awal (clues)**, karena papan dengan 26 clues bisa lebih mudah daripada papan dengan 30 clues. Klasifikasi level harus didasarkan pada tingkat kerumitan teknik deduksi manusia (Human-Style Logic Solver) yang diperlukan untuk memecahkan papan tersebut.

## **3.2 Tabel Klasifikasi 6 Tingkat Kesulitan**

| Level | Estimasi Clues Awal | Teknik Logika Utama yang Dibutuhkan | Target Durasi | Pengali Skor | Tujuan Desain |
| :---- | :---- | :---- | :---- | :---- | :---- |
| **Pemula (Beginner)** | 42–48 sel | Full House (Last Free Cell), Naked Single dasar | 2–4 menit | 1,0x | Onboarding (FTUE), membantu pemain baru memahami aturan tanpa frustrasi. |
| **Mudah (Easy)** | 36–41 sel | Naked Single, Hidden Single | 4–7 menit | 1,2x | Permainan santai sehari-hari dan pemanasan otak. |
| **Sedang (Medium)** | 32–35 sel | Hidden Single kompleks, Naked Pair, Hidden Pair, Pointing Pairs (Locked Candidates) | 8–12 menit | 1,5x | Tulang punggung permainan bagi mayoritas pengguna reguler. |
| **Sulit (Hard)** | 28–31 sel | Naked/Hidden Triple, Box/Line Reduction, X-Wing dasar | 13–20 menit | 2,0x | Tantangan serius yang mulai menuntut penggunaan Notes secara aktif. |
| **Ahli (Expert)** | 24–27 sel | X-Wing, XY-Wing, Swordfish, Naked/Hidden Quad | 20–35 menit | 3,0x | Mempertahankan pemain berpengalaman dan mendorong penggunaan Smart Hint. |
| **Master / Extreme** | 17–23 sel | XY-Chain, Simple Coloring, Unique Rectangle, Forcing Chains | 35–60+ menit | 4,0x | Prestise, tantangan elit, dan konten papan peringkat kompetitif. |

## **3.3 Mode Permainan Tambahan & Progresi**

* **Daily Challenge (Tantangan Harian):** Satu puzzle baru setiap hari dengan tingkat kesulitan bervariasi (misal Senin Mudah, meningkat hingga Minggu Sulit/Ahli). Menyelesaikan seluruh tantangan dalam satu bulan menghadiahkan Trofi Bulanan. Fitur ini merupakan pendorong utama retensi jangka panjang.  
* **Journey / Campaign Mode:** Rangkaian level berjenjang bertema (misal 100 tahap per bab) dengan tantangan mini, seperti menyelesaikan papan tanpa kesalahan atau di bawah batas waktu tertentu.  
* **Turnamen Mingguan (Seasonal Events):** Event berbasis poin kumulatif selama 3–7 hari untuk menggerakkan kompetisi ringan antar pemain.  
* **Roadmap Varian Masa Depan:** Mini Sudoku 6×6 (untuk sesi cepat 1–2 menit atau pemula anak), Killer Sudoku (aturan penjumlahan dalam kandang/cages), dan X-Sudoku (aturan tambahan pada dua garis diagonal utama).

# **4\. Target KPI Aplikasi (Key Performance Indicators)**

Untuk mengevaluasi kesehatan produk sejak peluncuran MVP hingga tahap pertumbuhan (Scale), berikut adalah target KPI yang disusun berdasarkan benchmark industri game puzzle mobile.

## **4.1 KPI Retensi Pengguna (Retention)**

| Metrik | Definisi | Target MVP (Tahap Awal) | Target Optimal (Skala/Growth) |
| :---- | :---- | :---- | :---- |
| **Day 1 (D1) Retention** | Persentase pengguna baru yang kembali bermain 1 hari setelah instalasi | \>= 35% | \>= 45% |
| **Day 7 (D7) Retention** | Persentase pengguna baru yang kembali bermain pada hari ke-7 | \>= 15% | \>= 22% |
| **Day 30 (D30) Retention** | Persentase pengguna baru yang masih aktif pada hari ke-30 | \>= 6% | \>= 12% |
| **Stickiness (DAU / MAU)** | Rasio pengguna aktif harian terhadap pengguna aktif bulanan | \>= 20% | \>= 30% |

## **4.2 KPI Keterlibatan & Gameplay (Engagement)**

| Metrik | Target | Catatan / Aksi Evaluasi |
| :---- | :---- | :---- |
| **FTUE / Tutorial Completion Rate** | \>= 85% | Jika di bawah 80%, sederhanakan tutorial interaktif agar selesai dalam waktu kurang dari 90 detik. |
| **Average Session Length** | 8 – 15 menit | Mengindikasikan pemain menyelesaikan minimal 1 papan per sesi. |
| **Sessions per DAU** | 1,5 – 2,5 sesi/hari | Didorong melalui notifikasi Daily Challenge yang tidak mengganggu. |
| **Puzzle Completion Rate** | Pemula/Mudah: \>= 80%Sedang: \>= 65%Sulit: \>= 45%Ahli/Master: \>= 25–30% | Jika tingkat penyelesaian jauh di bawah target, tinjau ulang algoritma rating kesulitan. |
| **Daily Challenge Participation** | \>= 30% dari DAU | Indikator kuat kebiasaan bermain harian (habit-forming). |
| **Hint Usage Rate** | 0,5 – 1,5 hint per puzzle | Menunjukkan tingkat kesulitan menantang sekaligus membuka peluang monetisasi Rewarded Ads. |

## **4.3 KPI Monetisasi (Monetization — Model Hybrid)**

| Metrik | Target Global (Tier Campuran) | Target Pasar Indonesia / SEA | Keterangan |
| :---- | :---- | :---- | :---- |
| **ARPDAU** | \$0.04 – \$0.08 | \$0.01 – \$0.03 | Total pendapatan iklan \+ IAP dibagi DAU. |
| **Rewarded Ad Opt-in Rate** | \>= 25% – 35% DAU | \>= 25% – 35% DAU | Pemain menonton iklan sukarela untuk Hint tambahan atau Second Chance. |
| **Ad Impressions / DAU** | 3 – 6 tayangan/hari | 4 – 7 tayangan/hari | Hindari iklan interstitial di tengah permainan agar tidak memicu uninstall. |
| **IAP Conversion Rate** | 1,5% – 3,5% | 0,5% – 1,5% | Paket utama: Hapus Iklan (Remove Ads), Paket Hint, dan Tema Papan Premium. |
| **ROAS D30 (LTV / CPI)** | \>= 1,2x – 1,5x | \>= 1,2x | Rasio nilai pelanggan terhadap biaya akuisisi iklan. |

## **4.4 KPI Kesehatan Teknis & Kepuasan Pengguna (Technical & Store Health)**

| Metrik | Target Wajib | Alasan Operasional |
| :---- | :---- | :---- |
| **Crash-Free Users Rate** | \>= 99,5% | Stabilitas tinggi mencegah hilangnya progres puzzle yang sedang berjalan. |
| **ANR (Application Not Responding)** | \< 0,3% | Menjaga kelayakan visibilitas algoritma di Google Play Store. |
| **App Cold Start Time** | \< 2 detik | Pemain game puzzle menginginkan akses instan saat waktu luang singkat. |
| **Waktu Muat / Generate Puzzle** | \< 200 milidetik | Gunakan bank puzzle pre-generated untuk level Sulit–Master agar tidak terjadi lag. |
| **Rating Toko Aplikasi** | \>= 4,6 bintang | Minta rating secara kontekstual tepat setelah pemain menang (bukan saat kalah/error). |

## **4.5 Daftar Event Analitik Wajib (Event Tracking Plan)**

Implementasikan pencatatan event (menggunakan Firebase Analytics, Amplitude, atau GameAnalytics) sejak versi 1.0:

* **Onboarding:** `tutorial_start`, `tutorial_step_complete`, `tutorial_complete`, `tutorial_skip`.  
* **Gameplay:** `puzzle_start` (parameter: difficulty, mode), `mistake_made`, `hint_used` (parameter: hint\_type, source), `notes_toggled`, `puzzle_complete` (parameter: duration\_sec, mistakes\_count, hints\_count, score), `puzzle_fail`, `puzzle_abandon`.  
* **Monetisasi:** `ad_rewarded_offered`, `ad_rewarded_completed`, `ad_interstitial_shown`, `iap_store_opened`, `iap_purchase_completed`.  
* **Retensi:** `daily_challenge_opened`, `daily_challenge_completed`, `streak_updated`.

# **5\. Catatan Teknis & Rekomendasi Implementasi Singkat**

1. **Strategi Bank Puzzle & Transformasi Isomorfik:** Daripada selalu men-generate papan Expert/Master secara real-time di perangkat pengguna (yang bisa lambat), simpan ribuan template puzzle terverifikasi secara lokal, lalu terapkan transformasi matematis sah (permutasi angka 1–9, tukar baris/kolom dalam satu pita 3×3, rotasi 90/180/270 derajat, dan refleksi). Teknik ini menghasilkan jutaan papan unik secara instan dan 100% bisa dimainkan secara **offline**.  
2. **Auto-Save Status Papan:** Simpan state permainan secara lokal di setiap langkah input agar pemain dapat menutup aplikasi kapan saja dan melanjutkannya tepat dari posisi terakhir.  
3. **Aksesibilitas & Kenyamanan Visual:** Sediakan minimal 3 tema awal (Terang/Kertas, Gelap/Dark Mode, dan Sepia/Ramah Mata) serta opsi ukuran font angka untuk menjangkau demografi pemain dewasa dan lansia yang merupakan segmen besar pengguna Sudoku.

