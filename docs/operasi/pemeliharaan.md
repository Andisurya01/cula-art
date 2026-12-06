# Pemeliharaan

Rutinitas supaya server, dependensi, kunci, biaya AI, dan ruang disk tetap sehat setelah go-live. Sebagian besar hanya pengecekan beberapa menit; perubahan besar (upgrade versi mayor, rotasi kunci) dikerjakan terencana.

Blok `bash` dijalankan di server lewat SSH, blok `powershell` di laptop (folder proyek). Query SQL dijalankan di server dengan `sudo -u galeri psql -d galeri_prod` (tanpa password, lewat socket lokal).

## Jadwal ringkas

| Kapan | Apa | Bagian |
| --- | --- | --- |
| Mingguan | Backup ada dan tersalin, error di log, ruang disk | [Mingguan](#mingguan) |
| Bulanan | Update OS, biaya AI, `npm outdated`, ukuran tabel, sesi aktif | [Bulanan](#bulanan) |
| Tiga bulanan | Uji pulihkan, sisa kode pemulihan, `npm audit` | [Tiga bulanan](#tiga-bulanan) |
| Tahunan | Rotasi kunci, perpanjangan domain/VPS, umur LTS, tinjau halaman hukum | [Tahunan](#tahunan) |

## Mingguan

1. Backup hari ini ada di server dan di salinan luar server: [Memantau backup](backup-pulihkan.md#memantau-backup).
2. Error aplikasi seminggu terakhir:

   ```bash
   journalctl -u galeri -p warning --since "7 days ago" --no-pager | tail -n 50
   ```

3. Ruang disk: `df -h /` di bawah 80% (lihat [Ruang disk](#ruang-disk)).
4. Studio → **Pesanan**: tidak ada pesanan **Perlu refund** yang terlupa, dan linimasa pesanan baru tidak berisi "Email gagal".

## Bulanan

1. [Update OS](#update-os-dan-paket-server), lalu reboot jika diminta.
2. [Biaya Asisten AI](#biaya-asisten-ai) bulan lalu dibanding tagihan Anthropic Console.
3. `npm outdated` di laptop; pasang update patch/minor ([Update dependensi](#update-dependensi)).
4. Ukuran database dan tabel ([Pembersihan data](#pembersihan-data)).
5. Studio → **Pengaturan** → **Akun & keamanan** → **Sesi aktif**: cabut perangkat yang tidak dikenal.
6. (Opsional) Unduh arsip dari **Pengaturan** → **Ekspor** ([pelengkap backup](backup-pulihkan.md#ekspor-dari-studio-pelengkap)).

## Tiga bulanan

1. [Uji pulihkan](backup-pulihkan.md#uji-pulihkan-berkala).
2. **Pengaturan** → **Akun & keamanan** → **Kode pemulihan 2FA**: jika sisa sedikit, **Buat ulang kode** dan simpan yang baru.
3. `npm audit` di laptop ([Update dependensi](#update-dependensi)).
4. [Sertifikat HTTPS](#sertifikat-https) dan log Caddy tanpa error perpanjangan.

## Tahunan

1. [Rotasi kunci dan password](#rotasi-kunci-dan-password).
2. Perpanjangan domain (aktifkan perpanjangan otomatis di registrar) dan tagihan VPS.
3. Umur dukungan: Node 24 LTS, Ubuntu 24.04 LTS, dan PostgreSQL 18 masih didukung? Rencanakan upgrade sebelum masa dukungannya habis.
4. Halaman hukum masih cocok dengan kenyataan (kurir, penyedia, lama penyimpanan data, lama simpan backup). Mengubahnya = ubah kode lalu rilis ([go-live langkah 8](go-live.md#8-halaman-hukum)).

## Update dependensi

Dikerjakan di laptop, dirilis ke server lewat [update rilis](deploy.md#13-update-rilis).

1. Mulai dari kode bersih di cabang baru:

   ```powershell
   git status
   git switch -c update-dependensi
   npm outdated
   ```

2. Update patch/minor (mengikuti rentang `^` di `package.json`):

   ```powershell
   npm update
   ```

   `next`, `eslint-config-next`, `react`, dan `react-dom` dikunci ke versi persis, jadi tidak ikut `npm update`; upgrade dengan sengaja (langkah 4).
3. Cek lengkap. Hentikan preview `next start` dulu (Windows mengunci file engine Prisma):

   ```powershell
   npm run lint; if ($?) { npm run typecheck }; if ($?) { npm run test }; if ($?) { npm run build }
   ```

   Lalu coba di browser: login Studio, unggah foto karya, buka Galeri, dan checkout mode uji.
4. Upgrade versi mayor **satu paket per commit**:
   - **Next.js** (`next` + `eslint-config-next` dengan versi yang sama, biasanya bersama `react` dan `react-dom`): baca panduan upgrade resminya dan `node_modules/next/dist/docs/` setelah dipasang (aturan di `AGENTS.md`). Perhatikan header CSP dan `expireTime` di `next.config.ts`, batas body proxy (`proxyClientMaxBodySize`) dan matcher `src/proxy.ts`, cache gambar, dan revalidate Galeri.
   - **Prisma** (`prisma` dan `@prisma/client` selalu versi yang sama): `npm install prisma@<versi> @prisma/client@<versi>`. Prisma 7 adalah perubahan besar (cara membaca `.env` dan konfigurasi berubah); kerjakan di sesi tersendiri. Setelah upgrade, test integrasi menjalankan migrasi ke `galeri_test`, lalu cek `npx prisma migrate status` ke `galeri_dev`.
   - **`@anthropic-ai/sdk`**: test memakai mock. Uji dengan API asli berbiaya, jadi hanya dengan persetujuan pemilik.
   - **`nodemailer`**: setelah rilis, ulangi [uji kirim SMTP](go-live.md#5-email-smtp) di server.
5. `npm audit` (atau `npm audit --omit=dev` untuk paket yang ikut berjalan di server). Temuan lama yang hanya ada di CLI pengembangan (`prisma`, `shadcn`) dicatat di [Fase 2](../FASE-2.md#hasil-dan-keputusan-implementasi) dan menunggu Prisma 7.
6. Commit `package.json` dan `package-lock.json`, push, lalu update rilis. `npm ci` di server memasang versi persis dari lockfile.

Samakan versi mayor Node di laptop dan server (`node -v`; server memakai Node 24 LTS), supaya yang diuji di laptop sama dengan yang berjalan di server.

## Update OS dan paket server

`unattended-upgrades` memasang update keamanan setiap hari secara otomatis (log: `/var/log/unattended-upgrades/`). Sebulan sekali:

```bash
sudo apt update && apt list --upgradable
sudo apt full-upgrade -y
sudo apt autoremove -y
[ -f /var/run/reboot-required ] && cat /var/run/reboot-required.pkgs
```

Jika perlu reboot, lakukan di jam sepi:

```bash
sudo reboot
# setelah menyala lagi:
systemctl is-active galeri caddy postgresql
curl -s http://127.0.0.1:3000/api/health
```

Yang perlu diketahui:

- Update minor PostgreSQL me-restart database; aplikasi tersambung lagi sendiri. Cek `/api/health` setelahnya.
- Update Node lewat apt baru dipakai setelah `sudo systemctl restart galeri`.
- Upgrade versi mayor (Node 24 → berikutnya, PostgreSQL 18 → berikutnya, Ubuntu 24.04 → berikutnya) tidak otomatis. Rencanakan terpisah: backup dulu, uji di laptop, lalu `npm ci` + build ulang (Node) atau `pg_upgradecluster` (PostgreSQL). Alternatif yang lebih bersih: VPS baru + [pulihkan dari backup](backup-pulihkan.md#server-hilang-total).

## Rotasi kunci dan password

Urutan aman: **buat yang baru → tulis di `.env` → restart → cek → cabut yang lama**. Ubah `.env` dengan `sudo nano /srv/galeri/app/.env`, dan perbarui salinannya di pengelola password. Rotasi segera jika kunci mungkin bocor (tertempel di chat, commit, atau screenshot); selain itu setahun sekali cukup.

| Kunci | Langkah |
| --- | --- |
| `ANTHROPIC_API_KEY` | 1. Anthropic Console → API keys → buat kunci baru khusus server. 2. Ganti di `.env`, `sudo systemctl restart galeri`. 3. **Pengaturan** → **Panduan AI**: "Kunci API: terpasang"; coba satu tombol Bantu AI. 4. Nonaktifkan kunci lama di Console. |
| `SMTP_PASS` (app password Gmail) | 1. Buat app password baru di Akun Google. 2. Ganti di `.env`, restart. 3. Ulangi [uji kirim SMTP](go-live.md#5-email-smtp). 4. Cabut app password lama. Catatan: mengganti password akun Google mencabut semua app password, jadi email toko berhenti sampai app password baru dipasang. |
| `MIDTRANS_SERVER_KEY` | Hanya jika perlu (bocor atau diduga bocor); notifikasi yang ditandatangani kunci baru ditolak sampai server memakai kunci yang sama. 1. Pastikan tidak ada pesanan **Menunggu pembayaran**, lalu matikan toko (**Pengaturan** → **Toko**). 2. Ganti Server Key di dashboard Midtrans (ikuti petunjuk Midtrans). 3. Ganti di `.env`, restart; cek "Pembayaran: siap" dengan mode yang benar. 4. Nyalakan toko. 5. Cek riwayat notifikasi di dashboard; untuk pesanan yang terdampak, **Cek status pembayaran** di detail pesanan. |
| Password database | Lihat di bawah. |
| Password admin Studio | **Pengaturan** → **Akun & keamanan** → **Password** (sesi lain ikut dicabut). Lupa: `admin:reset-password` ([Pemecahan masalah](pemecahan-masalah.md#tidak-bisa-login-ke-studio)). |
| Kode pemulihan 2FA | **Pengaturan** → **Akun & keamanan** → **Buat ulang kode**. |
| Kunci age backup | Jika kunci privat bocor: buat pasangan baru ([Kunci enkripsi](backup-pulihkan.md#kunci-enkripsi-age)), ganti `AGE_RECIPIENT` di jadwal backup. Simpan kunci lama sampai backup lama terhapus dari semua salinan. |
| Deploy key GitHub, kunci SSH | Saat laptop hilang atau akses dicabut: buat kunci baru, hapus yang lama dari GitHub (Deploy keys) dan dari `~/.ssh/authorized_keys` di server. |

Password database (aplikasi berhenti sebentar antara langkah 3 dan 4):

```bash
openssl rand -hex 24                          # 1. password baru → pengelola password
sudo nano /srv/galeri/app/.env                # 2. ganti password di DATABASE_URL
sudo -u postgres psql -c '\password galeri'   # 3. ketik password baru yang sama (dua kali)
sudo systemctl restart galeri                 # 4.
curl -s http://127.0.0.1:3000/api/health
```

Backup memakai akses lokal `postgres`, jadi tidak terpengaruh password ini.

## Log

| Log | Perintah |
| --- | --- |
| Aplikasi | `journalctl -u galeri -f` (ikuti), `journalctl -u galeri -n 200 --no-pager`, `journalctl -u galeri --since "1 hour ago"` |
| Caddy (sertifikat, konfigurasi) | `journalctl -u caddy -n 100 --no-pager` |
| Akses web (JSON) | `sudo tail -f /var/log/caddy/galeri.log`; jumlah respons 5xx: `sudo grep -c '"status":5' /var/log/caddy/galeri.log` |
| PostgreSQL | `journalctl -u postgresql@18-main`, `/var/log/postgresql/postgresql-18-main.log` |
| Backup | `/var/log/galeri-backup.log` (cron) atau `journalctl -u galeri-backup` (timer) |

Yang perlu diketahui:

- Aplikasi tidak menulis data pembeli, isi notifikasi Midtrans, atau kunci ke log; pesanan hanya disebut dengan kodenya.
- Log akses Caddy memuat IP pengunjung dan URL, termasuk tautan status pesanan (`/pesanan/<token>`). Jangan membagikannya.
- Log akses Caddy dirotasi sendiri (10 MiB × 5 file). Ukuran journal: `journalctl --disk-usage`; kecilkan dengan `sudo journalctl --vacuum-time=60d`.

## Biaya Asisten AI

- Studio → **Pengaturan** → **Panduan AI** → **Pemakaian bulan ini**: panggilan, token, biaya dibanding batas, dan persentase draf yang dipakai. Bulan dan hari dihitung WIB.
- Batasnya di kartu **Pengaturan teknis**: **Batas biaya per bulan** dan **Batas panggilan per hari**. Setiap panggilan dicek sebelum dikirim; panggilan yang sedang berjalan ikut dihitung dengan biaya terburuknya.
- Biaya di Studio adalah perkiraan dari tabel harga `src/features/ai/models.ts`, bukan tagihan. Tagihan sebenarnya ada di Anthropic Console; pasang juga batas pengeluaran bulanan di sana sebagai pengaman kedua. Jika harga Anthropic berubah, perbarui tabel harga itu (pekerjaan kode).
- Riwayat per bulan:

  ```bash
  sudo -u galeri psql -d galeri_prod <<'SQL'
  SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS bulan,
         count(*) AS panggilan,
         round(sum("costUsd")::numeric, 2) AS biaya_usd,
         count(*) FILTER (WHERE accepted) AS draf_dipakai
  FROM "AiRun" GROUP BY 1 ORDER BY 1;
  SQL
  ```

Detail cara kerja batas: [Asisten AI (teknis)](../teknis/asisten-ai.md).

## Pembersihan data

Beberapa tabel tumbuh terus. Yang sudah dirapikan oleh kode, dan yang belum:

| Tabel | Tumbuh karena | Pembersihan di kode |
| --- | --- | --- |
| `Session`, `LoginChallenge` | Setiap login | Yang kedaluwarsa dihapus setiap ada percobaan login (`pruneAuthRecords` di `src/features/auth/rate-limit.ts`) |
| `LoginAttempt` | Setiap percobaan login | Lebih dari 1 hari dihapus setiap ada percobaan login |
| `CheckoutAttempt` | Setiap checkout | Lebih dari 1 hari dihapus, tetapi hanya dengan peluang 5% per checkout (`src/features/shop/rate-limit.ts`) |
| `SuggestionDismissal` | **Sembunyikan 7 hari** di saran | Yang sudah lewat dihapus saat menyembunyikan saran lain |
| `AiRun` | Setiap panggilan AI (termasuk hasilnya, `outputJson`) | **Belum ada** |
| `Order`, `OrderItem`, `OrderEvent`, `Payment` | Setiap checkout, termasuk yang kedaluwarsa | **Belum ada** (catatan transaksi) |
| File di `UPLOAD_DIR` | Unggahan | Menghapus foto, karya, atau proyek ikut menghapus filenya; file yatim tidak dibersihkan |

Data kerja (ide, konten, post, metrik, karya) memang disimpan dan tidak dibersihkan.

Cek ukuran (bulanan):

```bash
sudo -u galeri psql -d galeri_prod <<'SQL'
SELECT pg_size_pretty(pg_database_size('galeri_prod')) AS ukuran_database;
SELECT relname AS tabel, n_live_tup AS baris, pg_size_pretty(pg_total_relation_size(relid)) AS ukuran
FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 10;
SELECT status, count(*) AS pesanan, min("createdAt") AS tertua FROM "Order" GROUP BY status ORDER BY status;
SQL
```

Selama tabel kecil (di bawah puluhan MB), tidak perlu apa-apa. Jika perlu merapikan, query berikut aman: menghapus hanya yang memang sudah tidak dipakai, sama seperti yang dilakukan kode. Jalankan setelah backup.

```bash
sudo -u galeri psql -d galeri_prod <<'SQL'
BEGIN;
DELETE FROM "LoginAttempt"        WHERE "createdAt" < (now() AT TIME ZONE 'UTC') - interval '1 day';
DELETE FROM "Session"             WHERE "expiresAt" < (now() AT TIME ZONE 'UTC');
DELETE FROM "LoginChallenge"      WHERE "expiresAt" < (now() AT TIME ZONE 'UTC');
DELETE FROM "CheckoutAttempt"     WHERE "createdAt" < (now() AT TIME ZONE 'UTC') - interval '1 day';
DELETE FROM "SuggestionDismissal" WHERE "until" <= (now() AT TIME ZONE 'UTC');
COMMIT;
SQL
```

`AiRun` lebih dari 13 bulan boleh dihapus jika tabelnya besar. Batas biaya hanya memakai bulan berjalan, dan perkiraan biaya memakai 200 panggilan terakhir per model. Riwayat biaya bulan-bulan itu ikut hilang, jadi unduh `data.json` dari **Ekspor** dulu jika ingin menyimpannya:

```bash
sudo -u galeri psql -d galeri_prod <<'SQL'
BEGIN;
DELETE FROM "AiRun" WHERE "createdAt" < (now() AT TIME ZONE 'UTC') - interval '13 months' AND status <> 'RUNNING';
COMMIT;
SQL
```

**Pesanan lama:** belum ada alat penghapusan, dan sengaja tidak diberi query di sini. Menghapus pesanan meninggalkan salinan fotonya (`OrderItem.imageKey`) sebagai file yatim, dan pesanan **Perlu refund** (dibatalkan atau kedaluwarsa tetapi sudah dibayar) tidak boleh ikut terhapus. Lama penyimpanan yang dijanjikan Kebijakan Privasi perlu alat khusus (ide pengembangan).

**File yatim** (cek saja, tanpa menghapus):

```bash
sudo -u galeri psql -d galeri_prod -At <<'SQL' | LC_ALL=C sort > /tmp/dirujuk.txt
SELECT "storageKey" FROM "ArtworkImage"
UNION SELECT "storageKey" FROM "ProjectPhoto" WHERE "storageKey" IS NOT NULL
UNION SELECT "avatarKey" FROM "Setting" WHERE "avatarKey" IS NOT NULL
UNION SELECT "imageKey" FROM "OrderItem" WHERE "imageKey" IS NOT NULL;
SQL
sudo ls /srv/galeri/uploads | LC_ALL=C sort > /tmp/ada.txt
echo "yatim: $(comm -13 /tmp/dirujuk.txt /tmp/ada.txt | wc -l)"
comm -23 /tmp/dirujuk.txt /tmp/ada.txt        # dirujuk tetapi hilang: harus kosong
rm /tmp/dirujuk.txt /tmp/ada.txt
```

File yatim (termasuk sisa `*.tmp` dari simpan yang terputus) hanya memakan ruang. Belum ada skrip untuk menghapusnya dengan aman.

## Sertifikat HTTPS

Caddy menerbitkan dan memperpanjang sertifikat sendiri (sekitar 30 hari sebelum habis). Syaratnya port 80 dan 443 terbuka dan DNS tetap mengarah ke server.

```bash
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -enddate
journalctl -u caddy --since "30 days ago" --no-pager | grep -iE "certificate|renew|error" | tail -n 20
```

Tanggal `notAfter` harus lebih dari sebulan ke depan. Jika perpanjangan gagal, lihat [Pemecahan masalah](pemecahan-masalah.md#sertifikat-https-tidak-terbit).

## Ruang disk

```bash
df -h /
sudo du -sh /srv/galeri/uploads /var/backups/galeri /srv/galeri/app/.next /var/lib/postgresql /var/log 2>/dev/null
journalctl --disk-usage
```

Yang paling cepat tumbuh biasanya backup: foto disalin utuh setiap hari selama `KEEP_DAYS` hari. Jika ruang mulai sempit (di atas 80%):

1. Kecilkan `KEEP_DAYS` di jadwal backup ([Pasang backup harian](backup-pulihkan.md#pasang-backup-harian)).
2. Hapus cache gambar hasil optimasi (dibuat ulang saat dibutuhkan): `sudo rm -rf /srv/galeri/app/.next/cache/images`.
3. `sudo apt autoremove -y && sudo apt clean`, `sudo journalctl --vacuum-time=60d`, `sudo -u galeri npm cache clean --force`.
4. Jika tetap kurang: perbesar disk VPS.

Disk penuh membuat database berhenti menulis dan unggahan gagal ([Pemecahan masalah](pemecahan-masalah.md#disk-penuh)).

## Terkait

- [Deploy ke VPS](deploy.md)
- [Backup dan pemulihan](backup-pulihkan.md)
- [Pemecahan masalah](pemecahan-masalah.md)
- [Skrip](../teknis/skrip.md), [Testing](../teknis/testing.md), [Model data](../teknis/data-model.md), [Keamanan](../teknis/keamanan.md)
