# Analitik dan rumus

Rumus metrik, skor, status H+1/H+7, KPI, mesin aturan saran, eksperimen, dan review mingguan, beserta fungsi yang menghitungnya. Semua angka di Studio berasal dari fungsi murni di `src/lib/analytics/`. Spesifikasi produk ada di [PRD: Metrik, rumus, dan aturan saran](../PRD.md#metrik-rumus-dan-aturan-saran); cara membacanya di layar ada di [Analitik](../panduan/08-analitik.md).

## Aturan modul

- `src/lib/analytics/*` adalah fungsi murni: masukan data mentah, keluaran angka atau saran. Tidak boleh mengimpor Prisma, React, atau Next.
- Setiap fungsi punya unit test di sebelahnya, termasuk `views = 0` (hasil 0, bukan NaN) dan data kosong.
- **Metrik tidak pernah dicampur antarplatform.** Fungsi yang menerima banyak platform menyaring sendiri, supaya pemanggil tidak bisa mencampur. Field `views` berisi views untuk TikTok dan reach untuk Instagram.
- **AI tidak menghitung.** Angka dihitung di sini lalu dikirim ke AI sebagai data jadi.
- **Satu sumber skor per post:** `getScoredPosts()` (`src/features/metrics/queries.ts`, `cache()` per request) menghitung status dan skor semua post tayang. Halaman menyaring hasilnya; jangan menghitung ulang skor setelah menyaring.

## Rumus dasar

`src/lib/analytics/metrics.ts`. Semua rate memakai `safeRatio`: `views ≤ 0` atau hasil tidak terhingga → 0.

| Angka | Rumus | Fungsi |
| --- | --- | --- |
| Engagement rate (%) | (likes + comments + shares + saves) / views × 100 | `engagementRate` |
| Save rate (%) | saves / views × 100 | `saveRate` |
| Share rate (%) | shares / views × 100 | `shareRate` |
| Follow rate (per 1.000 views) | follows / views × 1000 | `followRate` |
| Skor konten | (1·likes + 2·comments + 3·shares + 3·saves + 5·follows) / views × 1000 | `contentScore` |
| Median | nilai tengah; jumlah genap = rata-rata dua nilai tengah; array kosong → 0 | `median` |

Bobot skor default ada di `DEFAULT_SCORE_WEIGHTS` dan bisa diubah di Pengaturan → Skor (`Setting.scoreWeightsJson`).

## Snapshot dan status metrik

`src/lib/analytics/snapshots.ts`.

- **Snapshot yang dipakai:** H+7, cadangan H+1 (`pickBestSnapshot`). Angka dari H+1 diberi penanda di UI. Snapshot `CUSTOM` tidak dipakai untuk skor.
- **Status** dihitung dari `postedAt` (`metricStatus`), tanpa tabel jadwal:

| Status | Kondisi (diperiksa berurutan) |
| --- | --- |
| `COMPLETE` (Lengkap) | Ada snapshot H+7. |
| `NEED_H7` (Perlu H+7) | Umur post ≥ 7 hari. H+1 tidak ditagih lagi. |
| `WAITING_H7` (Menunggu H+7) | Ada H+1, umur < 7 hari. |
| `NEED_H1` (Perlu H+1) | Umur ≥ 24 jam, belum ada H+1. |
| `WAITING_H1` (Menunggu H+1) | Umur < 24 jam. |

- **Daftar tertunda** (`pendingMetrics`): Perlu H+1 lebih dulu (hanya ditagih sampai hari ke-7), lalu yang paling lama lewat.

## Skor relatif

`scorePosts` di `src/lib/analytics/scoring.ts`:

- Per platform, post diurutkan menurut `postedAt` (lalu `id`).
- **Pembanding** sebuah post = sampai 10 post sebelumnya (`RELATIVE_SCORE_WINDOW`) di platform yang sama yang sudah punya skor. Tidak terikat rentang filter, jadi harus dihitung dari semua post tayang.
- **Skor relatif** = skor post / median skor pembanding. 1,5 = 50% lebih baik dari biasanya.
- Pembanding < 3 post (`MIN_COMPARISON_POSTS`), median 0, atau post belum punya snapshot → skor relatif `null` (tampil "—") dan post tidak masuk top/bottom.
- Post dengan `views = 0` punya skor 0 dan tetap menjadi pembanding.
- `topAndBottomPosts`: top dan bottom N menurut skor relatif, tanpa post yang sama di kedua daftar.

## Grup (pilar, format, hook, waktu, durasi)

`groupScores` di `src/lib/analytics/grouping.ts`, selalu untuk satu platform:

- Dimensi: `pillar`, `format`, `hookType`, `day` (hari WIB), `hour` (jam WIB), `dayHour` (hari + jam), `duration`.
- Kelompok durasi (`durationBucket`): < 15 detik, 15-29, 30-59, ≥ 60.
- Setiap grup berisi jumlah post dan median skor. Grup dengan < 3 post (`MIN_GROUP_POSTS`) ditandai "data belum cukup" dan tidak dipakai saran.

## KPI, followers, streak, tugas

| Angka | Aturan | Fungsi |
| --- | --- | --- |
| Rentang "N hari terakhir" | Mulai 00.00 WIB, hari ini dihitung hari ke-N | `rangeStart` (`kpi.ts`) |
| Rata-rata ER | Rata-rata ER per post yang punya snapshot; tanpa snapshot → `null` | `computeKpi` |
| Post per minggu | Jumlah post / (hari / 7) | `computeKpi` |
| Followers bertambah | Snapshot terakhir − snapshot pertama dalam rentang, per platform; < 2 snapshot → `null` | `followersGained` |
| Streak | Minggu WIB berturut-turut dengan post tayang ≥ target, dihitung per konten. Minggu berjalan menambah streak jika target sudah terpenuhi dan tidak memutusnya jika belum. | `weeklyStreak` (`streak.ts`) |
| Tugas hari ini | `OVERDUE` (lewat jadwal, belum tayang, maks. 7 hari ke belakang), `TODAY` (terjadwal hari ini, belum lewat), `NOT_READY` (terjadwal ≤ 2 hari lagi, belum Siap Posting) | `todayTasks` (`tasks.ts`) |
| Pengingat followers | Platform tanpa snapshot dalam 7 hari terakhir | `followerSnapshotReminders` (`tasks.ts`) |
| Perbandingan platform | Konten yang tayang dan punya snapshot di kedua platform, berdampingan. Tanpa total gabungan. | `comparePlatforms` (`compare.ts`) |

"Post per minggu" di Beranda dan target dihitung **per konten**, bukan per platform: satu konten yang tayang di TikTok dan Instagram dihitung satu.

## Mesin aturan saran

`computeSuggestions` di `src/lib/analytics/rules.ts`. Masukannya disusun sekali oleh `getRuleInput(now)` (`src/features/suggestions/queries.ts`); teks dan tautan saran dibuat `src/features/suggestions/copy.ts`.

- Dihitung saat halaman dibuka (tanpa background job).
- Aturan berbasis data (4-8) memakai skor relatif, hanya grup dengan ≥ 3 post, dan dihitung terpisah per platform. Satu saran per aturan per platform.
- **Unggul** = median skor relatif ≥ 1,2 (`STRONG_RELATIVE_SCORE`).
- Urutan: prioritas di tabel, lalu platform (TikTok, Instagram). Beranda menampilkan 3 teratas.

| Prioritas | Id | Kondisi | Konstanta |
| --- | --- | --- | --- |
| 1 | `rhythm` | Mulai Kamis WIB, konten tayang + terjadwal minggu ini < target (per konten). Menyebut maks. 2 konten Siap Posting yang belum terjadwal, terlama dulu. | `RHYTHM_FROM_ISO_DAY` 4, `RHYTHM_READY_LIMIT` 2 |
| 2 | `pending-metrics` | Ada post Perlu H+1 atau Perlu H+7, per platform. | |
| 3 | `stale-content` | Konten belum Posted di tahap yang sama > 7 hari (`isStale`). | `STALE_AFTER_DAYS` 7 |
| 4 | `best-pillar` | Pilar dengan median skor relatif tertinggi yang unggul. | `STRONG_RELATIVE_SCORE` 1,2 |
| 5 | `best-hook` | Tipe hook dengan median tertinggi yang unggul. | |
| 6 | `best-time` | Kombinasi hari + jam WIB dengan median tertinggi yang unggul. | |
| 7 | `continue-series` | Proyek belum Selesai, part tayang terakhir skor relatif ≥ 1 di salah satu platform, part berikutnya belum tayang/terjadwal. | `SERIES_MIN_RELATIVE_SCORE` 1 |
| 8 | `crosspost` | Skor relatif ≥ 1,2 di satu platform, tayang ≤ 30 hari lalu, belum ada versi tayang/terjadwal di platform lain. | `CROSSPOST_WINDOW_DAYS` 30 |
| 9 | `neglected-pillar` | Pilar aktif dengan porsi target > 0 tanpa post tayang 14 hari. Hanya jika total konten tayang ≥ 3; pilar yang dibuat < 14 hari lalu dilewati. | `NEGLECTED_PILLAR_DAYS` 14, `NEGLECTED_PILLAR_MIN_POSTS` 3 |
| 10 | `low-ideas` | Ide berstatus Baru < 5. | `LOW_IDEAS_THRESHOLD` 5 |

### Kunci dan sembunyikan

- Kunci saran: `aturan:platform:subjek` (`suggestionKey`), platform `-` untuk aturan yang tidak per platform. Pola: `SUGGESTION_KEY_PATTERN`. Kunci harus **stabil**, karena dipakai `SuggestionDismissal`.
- **Sembunyikan 7 hari** (`SUGGESTION_HIDE_DAYS`, `dismissUntil`): menyimpan kunci sampai waktu tertentu. Menyembunyikan lagi = diperpanjang dari sekarang.
- Pemenang "terbaik" yang disembunyikan tidak digantikan juara dua. Aturan bersubjek banyak (macet, seri, crosspost, pilar terabaikan) menampilkan subjek berikutnya yang tidak disembunyikan.
- `pending-metrics` muncul lagi sebelum waktunya hanya jika ada post baru yang jatuh tempo setelah disembunyikan (`freshAt`).

### Menambah aturan

1. Tambahkan id di `RULE_IDS` (urutan = prioritas) dan fungsi kandidatnya di `rules.ts`.
2. Tambahkan teks dan tautan di `src/features/suggestions/copy.ts`.
3. Test wajib: kasus positif, negatif, dan pemisahan platform (`rules.test.ts`).
4. Aksi yang mengubah data masukan aturan harus me-revalidate Beranda dan Review.

## Eksperimen

`compareExperiment` di `src/lib/analytics/experiments.ts`:

- Satu platform per eksperimen. Post dari platform lain diabaikan.
- **Hanya snapshot H+7.** Jika ada post yang belum punya H+7: status `WAITING_H7`. Tanpa post: `EMPTY`. Selain itu `READY`.
- Nilai per post dari metrik penentu (`metricValue`): skor, ER, save rate, share rate, follow rate, atau views. Per varian dihitung median.
- **Selisih** = (median B − median A) / median A × 100. Median A = 0 → `null` (tampil "—").
- **Usulan** (`proposeResult`), hipotesis selalu "B lebih baik dari A":
  - < 2 post per varian (`EXPERIMENT_MIN_POSTS_PER_VARIANT`) → belum bisa disimpulkan;
  - B unggul ≥ 10% dari A (`EXPERIMENT_MIN_LIFT`) → terbukti;
  - A unggul ≥ 10% dari B → tidak terbukti;
  - selain itu → selisih terlalu kecil.
- Usulan hanya saran; pemilik yang menyimpan kesimpulan.

## Review mingguan

`src/lib/analytics/review.ts`:

- Minggu = Senin-Minggu WIB (`reviewWeekStart`).
- **Pengingat** (`reviewReminder`): mulai Minggu 18.00 WIB (`REVIEW_REMINDER_HOUR`) sampai review minggu itu tersimpan. Senin-Selasa (`REVIEW_LATE_LAST_ISO_DAY` 2) tampil "Review minggu lalu belum diisi".
- **Ringkasan** (`weeklySummary`): jumlah konten tayang (per konten) vs target, lalu per platform: jumlah post, post terbaik dan terburuk menurut skor relatif (tidak pernah post yang sama), dan followers bertambah. Saran aktif ditambahkan pemanggil.
- **Followers bertambah** per minggu = snapshot terakhir sebelum minggu berakhir − snapshot terakhir sebelum minggu dimulai (jika tidak ada, snapshot pertama di minggu itu).
- Ringkasan dibekukan ke `WeeklyReview.summaryJson` saat review disimpan.

## Pemakaian AI

`src/lib/analytics/ai-usage.ts`:

- `summarizeAiUsage`: jumlah panggilan per status (OK, gagal, ditolak, berjalan), token, biaya, persentase draf dipakai (dari run OK), dan persentase batas bulanan yang terpakai.
- `estimateCallCost`: median biaya 20 run OK terakhir (`COST_ESTIMATE_SAMPLE`) untuk fitur + model yang sama; tanpa riwayat dipakai angka awal per fitur.

## Terkait

- [Analitik](../panduan/08-analitik.md)
- [Saran, Eksperimen, Review](../panduan/09-saran-eksperimen-review.md)
- [Model data](data-model.md)
- [Asisten AI](asisten-ai.md)
- [Fase 4: keputusan](../FASE-4.md#keputusan)
- [Fase 5: keputusan](../FASE-5.md#keputusan)
