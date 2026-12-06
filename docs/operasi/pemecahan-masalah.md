# Pemecahan masalah server

Daftar gejala yang mungkin muncul di server produksi, dengan penyebab yang mungkin, cara mengecek, dan perbaikannya. Untuk masalah pemakaian sehari-hari di Studio, lihat [Tanya jawab pengguna](../panduan/15-tanya-jawab.md).

Blok `bash` dijalankan di server lewat SSH, blok `powershell` di laptop. `example.com` = domain asli. Perintah `npm run …` dan `npx prisma …` dijalankan dari `/srv/galeri/app` sebagai user `galeri` (`sudo -u galeri …`).

Tiga perintah pertama untuk hampir semua masalah:

```bash
systemctl status galeri caddy postgresql --no-pager
curl -s http://127.0.0.1:3000/api/health
journalctl -u galeri -n 100 --no-pager
```

## Daftar gejala

| Gejala | Bagian |
| --- | --- |
| Situs tidak terbuka, error 502, atau koneksi ditolak | [Situs tidak bisa dibuka atau 502](#situs-tidak-bisa-dibuka-atau-502) |
| `galeri.service` gagal atau terus restart | [Aplikasi gagal start](#aplikasi-gagal-start) |
| `/api/health` menjawab 503, halaman error "database" | [Database tidak terhubung](#database-tidak-terhubung) |
| `prisma migrate deploy` gagal saat update | [Migrasi gagal](#migrasi-gagal) |
| Foto gagal diunggah atau tidak tampil | [Foto tidak tampil atau gagal diunggah](#foto-tidak-tampil-atau-gagal-diunggah) |
| Perubahan di Studio tidak muncul di Galeri | [Galeri tidak berubah setelah diedit](#galeri-tidak-berubah-setelah-diedit) |
| Tidak bisa masuk Studio (2FA hilang, lupa password, terkunci) | [Tidak bisa login ke Studio](#tidak-bisa-login-ke-studio) |
| Checkout: "Pembayaran online belum tersedia" atau galat lain | [Checkout menolak pembeli](#checkout-menolak-pembeli) |
| Sudah dibayar, pesanan tetap **Menunggu pembayaran** | [Notifikasi Midtrans tidak masuk](#notifikasi-midtrans-tidak-masuk) |
| Lewat batas bayar, pesanan tidak **Kedaluwarsa**, karya tetap Dipesan | [Pesanan tidak kedaluwarsa](#pesanan-tidak-kedaluwarsa) |
| Linimasa pesanan berisi "Email gagal" | [Email tidak terkirim](#email-tidak-terkirim) |
| Bantu AI menampilkan error atau batas tercapai | [Asisten AI error atau batas tercapai](#asisten-ai-error-atau-batas-tercapai) |
| Studio di HP menampilkan versi lama atau halaman offline | [Studio menampilkan versi lama](#studio-menampilkan-versi-lama) |
| Browser memperingatkan sertifikat | [Sertifikat HTTPS tidak terbit](#sertifikat-https-tidak-terbit) |
| Unggahan dan simpan gagal, log berisi `ENOSPC` | [Disk penuh](#disk-penuh) |
| `git merge`, `npm ci`, atau build gagal saat update | [Update rilis bermasalah](#update-rilis-bermasalah) |

## Situs tidak bisa dibuka atau 502

**Penyebab yang mungkin:** aplikasi mati atau sedang di-update (502 dari Caddy), Caddy mati (koneksi ditolak), DNS belum atau salah mengarah, port 80/443 tertutup.

**Cek:**

```bash
systemctl is-active galeri caddy
curl -s http://127.0.0.1:3000/api/health
journalctl -u caddy -n 50 --no-pager
sudo ufw status
```

```powershell
Resolve-DnsName example.com
curl.exe -sI https://example.com
```

**Perbaikan:**

1. `galeri` tidak aktif → [Aplikasi gagal start](#aplikasi-gagal-start).
2. `/api/health` 503 → [Database tidak terhubung](#database-tidak-terhubung).
3. Caddy tidak aktif → `sudo caddy validate --config /etc/caddy/Caddyfile`, perbaiki galatnya, lalu `sudo systemctl restart caddy`.
4. DNS salah → perbaiki record di registrar ([go-live langkah 1](go-live.md#1-domain-dan-dns)). Port tertutup → `sudo ufw allow 80,443/tcp`, dan cek firewall di panel penyedia VPS.
5. Saat [update rilis](deploy.md#13-update-rilis), 502 selama beberapa menit memang normal.

## Aplikasi gagal start

**Penyebab yang mungkin:**

- build belum ada atau gagal (`Could not find a production build`);
- `.next` atau file aplikasi milik `root` karena perintah dijalankan dengan `sudo` tanpa `-u galeri`;
- `.env` rusak (tanda kutip tidak tertutup);
- port 3000 dipakai proses lain;
- kehabisan memori (`MemoryMax=1G` di service);
- terlalu sering restart sehingga systemd berhenti mencoba.

**Cek:**

```bash
sudo systemctl status galeri --no-pager
journalctl -u galeri -n 100 --no-pager
ls -ld /srv/galeri/app/.next
sudo find /srv/galeri/app -maxdepth 2 ! -user galeri | head
sudo ss -ltnp | grep ':3000'
journalctl -u galeri --no-pager | grep -iE "oom|memory" | tail -n 5
```

**Perbaikan:**

1. File bukan milik `galeri` → `sudo chown -R galeri:galeri /srv/galeri/app`.
2. Build ulang: `cd /srv/galeri/app && sudo -u galeri npm run build`.
3. `.env` rusak → `sudo nano /srv/galeri/app/.env`, bandingkan dengan templat di [Deploy](deploy.md#6-file-env-produksi).
4. Port dipakai → hentikan proses itu (lihat PID di keluaran `ss`).
5. Jalankan lagi: `sudo systemctl reset-failed galeri && sudo systemctl restart galeri`, lalu `curl -s http://127.0.0.1:3000/api/health`.

## Database tidak terhubung

`/api/health` menjawab 503 `{"ok":false,"database":"error"}`. Log aplikasi berisi galat Prisma `P1001` (server tidak terjangkau) atau `P1000` (password ditolak).

**Penyebab yang mungkin:** PostgreSQL mati, password di `DATABASE_URL` tidak cocok, password berisi karakter yang merusak URL (`+`, `/`, `@`, `#`), disk penuh.

**Cek:**

```bash
pg_lsclusters                                       # 18 main … online
sudo systemctl status postgresql@18-main --no-pager
sudo tail -n 50 /var/log/postgresql/postgresql-18-main.log
sudo -u galeri psql -h localhost -d galeri_prod -c 'SELECT 1'   # ketik password dari DATABASE_URL
df -h /
```

**Perbaikan:**

1. PostgreSQL mati → `sudo systemctl start postgresql@18-main`, lalu baca log-nya jika gagal.
2. Password ditolak → atur password baru dan samakan dengan `.env` ([Rotasi password database](pemeliharaan.md#rotasi-kunci-dan-password)). Pakai password hex supaya aman di URL.
3. Disk penuh → [Disk penuh](#disk-penuh).
4. `sudo systemctl restart galeri`, lalu cek `/api/health` lagi.

## Migrasi gagal

`prisma migrate deploy` berhenti dengan galat (mis. `P3018` migrasi gagal diterapkan, atau `P3009` ada migrasi gagal sebelumnya).

**Cek:**

```bash
cd /srv/galeri/app
sudo -u galeri npx prisma migrate status
journalctl -u postgresql@18-main -n 50 --no-pager
```

Keluaran menyebut nama migrasi yang gagal dan galat SQL-nya (mis. data lama melanggar aturan baru).

**Perbaikan:**

1. Jangan menjalankan aplikasi dengan kode baru di atas skema setengah jadi. Biarkan `galeri` berhenti.
2. Jika penyebabnya jelas dan bisa diperbaiki di laptop (migrasi salah, data perlu dirapikan dulu): perbaiki, push, lalu:
   - jika PostgreSQL sudah membatalkan seluruh perubahan migrasi itu (biasanya begitu, dan `migrate status` menyebutnya gagal), tandai: `sudo -u galeri npx prisma migrate resolve --rolled-back <nama_migrasi>`;
   - jalankan update lagi.
3. Jika ragu atau perlu cepat kembali: pulihkan salinan pra-update ([Pulihkan database](backup-pulihkan.md#pulihkan-database)) dan kembali ke kode lama ([rollback](deploy.md#jika-update-gagal-rollback)).
4. **Jangan pernah** menjalankan `prisma migrate dev`, `prisma migrate reset`, atau `prisma db push` di server. `migrate reset` menghapus semua data.

## Foto tidak tampil atau gagal diunggah

**Penyebab yang mungkin:**

| Pesan atau tanda | Penyebab |
| --- | --- |
| "Ukuran foto maksimal 15 MB." | File terlalu besar. Batas aplikasi 15 MB; Caddy menolak body di atas 20 MB. |
| "Foto HEIC belum didukung…" | Format iPhone. Ubah setelan kamera ke **Paling Kompatibel**, atau kirim sebagai JPEG. |
| Galat umum, log berisi `EACCES` atau `EROFS` | Folder unggahan tidak bisa ditulis user `galeri`, atau tidak ada di `ReadWritePaths` service |
| Log berisi `ENOSPC` | [Disk penuh](#disk-penuh) |
| Foto lama tidak tampil, `/media/<key>` menjawab 404 | File hilang dari `UPLOAD_DIR`, atau `UPLOAD_DIR` menunjuk folder lain |
| Foto yang sudah dihapus masih terbuka lewat `/_next/image?url=…` | Cache gambar hasil optimasi (maks. 1 hari) |

**Cek:**

```bash
sudo grep '^UPLOAD_DIR=' /srv/galeri/app/.env          # harus /srv/galeri/uploads (path absolut)
ls -ld /srv/galeri/uploads                             # drwxr-x--- galeri galeri
sudo -u galeri test -w /srv/galeri/uploads && echo "bisa ditulis"
grep ReadWritePaths /etc/systemd/system/galeri.service
journalctl -u galeri -n 200 --no-pager | grep -iE "EACCES|EROFS|ENOSPC|sharp"
```

**Perbaikan:**

1. Izin → `sudo chown -R galeri:galeri /srv/galeri/uploads && sudo chmod 750 /srv/galeri/uploads`.
2. `UPLOAD_DIR` dipindah → samakan `.env` dan `ReadWritePaths`, lalu `sudo systemctl daemon-reload && sudo systemctl restart galeri`.
3. File hilang → [Pulihkan foto](backup-pulihkan.md#pulihkan-foto) dari backup, atau unggah ulang fotonya di Studio. Daftar file yang dirujuk tetapi hilang: [File yatim](pemeliharaan.md#pembersihan-data).
4. Foto yang dihapus harus hilang segera → `sudo rm -rf /srv/galeri/app/.next/cache/images`.

## Galeri tidak berubah setelah diedit

Halaman Galeri disimpan di cache server. Setiap simpan di Studio memperbaruinya saat itu juga; cadangannya, cache diperbarui paling lambat 1 jam.

**Penyebab yang mungkin:**

- karya belum **Terbit** (masih Draft atau Arsip), harga disembunyikan, atau toko nonaktif (tombol **Beli** memang tidak tampil);
- data diubah langsung lewat SQL, jadi tidak ada pembaruan cache;
- folder `.next` tidak bisa ditulis user `galeri`, sehingga cache gagal diperbarui (log berisi `EACCES`);
- tab browser lama.

**Cek:**

1. Studio → **Karya**: status karya dan syarat terbitnya.
2. Buka halaman di jendela privat atau tekan Ctrl+F5.
3. `journalctl -u galeri -n 100 --no-pager | grep -iE "EACCES|revalidat"` dan `ls -ld /srv/galeri/app/.next`.

**Perbaikan:**

1. Paksa pembaruan seluruh Galeri: buka **Pengaturan** → **Profil publik**, lalu simpan tanpa perubahan.
2. Izin `.next` salah → `sudo chown -R galeri:galeri /srv/galeri/app/.next`, lalu `sudo systemctl restart galeri`.
3. Karya tetap "Dipesan" padahal pembeli tidak membayar → [Pesanan tidak kedaluwarsa](#pesanan-tidak-kedaluwarsa).

## Tidak bisa login ke Studio

Skrip darurat dijalankan di server dari `/srv/galeri/app`; keduanya menanyakan email akun.

| Keadaan | Perbaikan |
| --- | --- |
| HP atau aplikasi authenticator hilang, kode pemulihan masih ada | Masuk dengan salah satu kode pemulihan di langkah 2FA. Untuk memasang authenticator baru: jalankan `sudo -u galeri npm run admin:reset-2fa`, lalu setup ulang saat login berikutnya. |
| HP hilang dan kode pemulihan habis atau hilang | `sudo -u galeri npm run admin:reset-2fa`, ketik `RESET`. Semua sesi dicabut; login berikutnya setup 2FA ulang dan menampilkan 10 kode pemulihan baru. |
| Lupa password | `sudo -u galeri npm run admin:reset-password`. Semua sesi dicabut; 2FA tetap aktif. |
| "Terlalu banyak percobaan gagal. Coba lagi dalam N menit." | Tunggu 15 menit. Kunci berlaku setelah 5 kali gagal, per IP (IPv6 per /64) dan per email. Darurat: `sudo -u galeri psql -d galeri_prod -c 'DELETE FROM "LoginAttempt" WHERE NOT success;'` |
| Login berhasil, tetapi selalu kembali ke `/masuk` | Studio dibuka lewat `http://` atau alamat IP. Cookie sesi hanya dikirim lewat HTTPS: pakai `https://example.com/masuk`. |
| Kode 2FA selalu ditolak | Jam HP tidak tepat (aktifkan waktu otomatis), atau kode yang sama dipakai dua kali (tunggu kode berikutnya). Cek jam server: `timedatectl` harus "System clock synchronized: yes". |

Jika akun terkunci terus-menerus padahal kamu tidak mencoba: seseorang menebak password dengan email admin. Pastikan email admin tidak dipublikasikan ([Deploy](deploy.md#10-akun-admin-pertama)).

## Checkout menolak pembeli

| Pesan di checkout | Penyebab dan perbaikan |
| --- | --- |
| "Pembayaran online belum tersedia…" | Konfigurasi Midtrans belum siap. Alasannya tertulis di **Pengaturan** → **Toko** → **Status konfigurasi**: kunci kosong, kunci Sandbox dengan `MIDTRANS_IS_PRODUCTION="true"` (atau sebaliknya), atau `PAYMENT_MOCK` di server. Perbaiki `.env`, lalu `sudo systemctl restart galeri`. |
| "Toko sedang tutup…" | Toko nonaktif di **Pengaturan** → **Toko**. |
| "Terlalu banyak percobaan checkout…" | Batas per IP: 10 checkout per 15 menit, 30 per hari. Wajar jika ada penyalahgunaan; jika banyak pembeli asli berbagi satu IP, semua tampak sama (lihat catatan Cloudflare di [go-live](go-live.md#1-domain-dan-dns)). |
| Tombol bayar nonaktif dengan petunjuk soal provinsi | Provinsi belum masuk zona ongkir aktif. Tambahkan di **Pengaturan** → **Toko**. |
| Pembeli diminta mencoba lagi setelah menekan bayar | Transaksi Midtrans gagal dibuat; pesanan dibatalkan diam-diam dan karya kembali Tersedia. Log: `journalctl -u galeri \| grep "gagal membuat pembayaran"`. `HTTP 401` = Server Key salah; "tidak bisa dihubungi" = koneksi keluar ke Midtrans terhambat. |

Selain itu, satu email hanya boleh punya 2 pesanan **Menunggu pembayaran** sekaligus.

## Notifikasi Midtrans tidak masuk

Pembeli sudah membayar, tetapi pesanan tetap **Menunggu pembayaran**.

**Penyebab yang mungkin:** Payment Notification URL salah atau hanya diisi di satu environment (Sandbox/Production), aplikasi sedang mati saat notifikasi dikirim, mode kunci di server tidak sama dengan environment yang mengirim notifikasi, atau server tidak bisa menghubungi Status API Midtrans.

Jawaban endpoint `POST /api/pembayaran/midtrans` (terlihat di riwayat notifikasi dashboard Midtrans dan di log Caddy):

| Kode | Arti |
| --- | --- |
| 200 | Diterima dan diproses |
| 400 | Isi notifikasi tidak valid |
| 401 | Signature tidak cocok: Server Key di server bukan kunci environment yang mengirim (mis. notifikasi Production, server masih kunci Sandbox) |
| 404 | `order_id` tidak dikenal (notifikasi dari environment lain atau aplikasi lain di akun Midtrans yang sama) |
| 502 | Server tidak bisa menghubungi Status API Midtrans |
| 503 | Pembayaran belum diatur di server |

**Cek:**

```bash
sudo grep '/api/pembayaran/midtrans' /var/log/caddy/galeri.log | tail -n 5   # lihat "status"
journalctl -u galeri --since "1 day ago" --no-pager | grep "\[toko\]"
curl -sI https://api.midtrans.com | head -1        # Sandbox: https://api.sandbox.midtrans.com
```

Cek juga **Pengaturan** → **Toko** → **Status konfigurasi**: badge (**Sandbox** atau **Produksi**) harus sama dengan environment dashboard tempat transaksi dibuat.

**Perbaikan:**

1. Perbaiki Notification URL di dashboard environment yang benar: `https://example.com/api/pembayaran/midtrans`.
2. Kunci tidak cocok → perbaiki `.env`, restart.
3. Ambil status langsung dari Midtrans: Studio → **Pesanan** → detail pesanan → **Cek status pembayaran**. Membuka menu **Pesanan** juga mengecek ulang pesanan yang lewat batas bayar ke Midtrans sebelum mengedaluwarsakannya, jadi pembayaran yang notifikasinya hilang tetap tercatat.
4. Midtrans mengirim ulang notifikasi yang dijawab selain 2xx, jadi setelah diperbaiki, notifikasi berikutnya diproses normal.
5. Jika pembayaran baru masuk setelah pesanan kedaluwarsa dan karyanya sudah tidak tersedia, pesanan ditandai **Perlu refund**: kembalikan dana di dashboard Midtrans, lalu **Tandai dikembalikan dananya**.

## Pesanan tidak kedaluwarsa

Tidak ada cron. Pesanan yang lewat batas bayar ditutup saat ada yang membuka keranjang, checkout, Studio → **Pesanan**, atau Beranda Studio. Dengan Midtrans ada tenggang 10 menit setelah batas bayar, lalu statusnya ditanyakan dulu ke Midtrans (paling sering sekali per menit per pesanan) sebelum ditutup.

**Penyebab yang mungkin:**

- belum ada yang membuka halaman-halaman itu sejak batas bayar lewat; selama itu detail karya di Galeri tetap "Dipesan" (keterbatasan yang sudah diketahui, lihat tindak lanjut di [Fase 8](../FASE-8.md#hasil-dan-keputusan-implementasi-3-des-2026));
- server tidak bisa menghubungi Status API Midtrans, sehingga pesanan dibiarkan dan dicoba lagi nanti;
- pembayaran kartu sedang ditinjau sistem anti-fraud Midtrans (status `capture`); pesanan menunggu keputusan Midtrans.

**Cek dan perbaikan:**

1. Buka Studio → **Pesanan**, tunggu 1 menit, buka lagi.
2. Masih menunggu → buka detail pesanan → **Cek status pembayaran**, dan lihat linimasanya.
3. Cek koneksi keluar: `curl -sI https://api.midtrans.com | head -1`.
4. Pembayaran kartu ditinjau → putuskan (terima atau tolak) di dashboard Midtrans; notifikasinya memperbarui pesanan.

## Email tidak terkirim

Linimasa pesanan berisi "Email gagal: … (alasan)". Gagal kirim tidak membatalkan pesanan.

| Alasan | Penyebab |
| --- | --- |
| `SMTP_HOST, … belum diisi` | Variabel SMTP kosong di `.env` |
| `OWNER_EMAIL belum diisi` | Email pemberitahuan ke pemilik tidak punya alamat tujuan |
| `server email menolak (EAUTH)` | Username atau app password salah, app password dicabut (mis. password akun Google diganti) |
| `server email menolak (ETIMEDOUT)`, `(ESOCKET)`, `(ECONNECTION)`, atau "tidak bisa dihubungi" | Host atau port salah, atau port SMTP keluar diblokir penyedia VPS |
| `server email menolak (EENVELOPE)` | Alamat penerima atau `MAIL_FROM` tidak valid |
| Email terkirim tetapi masuk spam | `MAIL_FROM` berbeda dari `SMTP_USER`, atau domain pengirim tanpa SPF/DKIM |

**Cek:**

```bash
sudo grep -oE '^(SMTP_[A-Z]+|MAIL_FROM|OWNER_EMAIL|MAIL_MOCK)=' /srv/galeri/app/.env
nc -vz smtp.gmail.com 465
```

Lalu jalankan [uji kirim SMTP](go-live.md#5-email-smtp): galatnya mencetak kode yang sama.

**Perbaikan:**

1. Perbaiki `.env` (app password baru, port 465 atau 587), lalu `sudo systemctl restart galeri`.
2. Port diblokir → minta penyedia VPS membukanya.
3. Kirim ulang email yang gagal: Studio → **Pesanan** → detail pesanan → tombol kirim ulang di entri "Email gagal", atau **Kirim ulang email**.
4. Badge Email di **Pengaturan** → **Toko** tertulis **Mode uji** → hapus `MAIL_MOCK` dari `.env` dan restart.

## Asisten AI error atau batas tercapai

| Pesan | Perbaikan |
| --- | --- |
| "Asisten AI nonaktif…" | **Pengaturan** → **Panduan AI** → nyalakan **AI aktif**. |
| "Kunci API Anthropic belum terpasang…" | Isi `ANTHROPIC_API_KEY` di `.env`, lalu `sudo systemctl restart galeri`. |
| "Kunci API Anthropic ditolak…" | Kunci salah ketik atau sudah dicabut. Buat kunci baru di Anthropic Console ([rotasi](pemeliharaan.md#rotasi-kunci-dan-password)). |
| "Batas N panggilan AI hari ini sudah tercapai…" | Tunggu besok (hari WIB), atau naikkan **Batas panggilan per hari**. |
| "Biaya AI bulan ini sudah mencapai batas US$…" | Naikkan **Batas biaya per bulan** jika memang perlu ([Biaya Asisten AI](pemeliharaan.md#biaya-asisten-ai)). |
| "Permintaan ke AI ditolak: …" | Pesan dari Anthropic, mis. saldo kredit habis atau batas pengeluaran di Console tercapai. Cek Console → Billing. |
| "Gagal terhubung ke layanan AI…" | Koneksi keluar: `curl -sI https://api.anthropic.com \| head -1` dari server. |
| "Model AI yang dipilih tidak tersedia untuk akun ini…" | Ganti **Model** di **Pengaturan teknis**. |
| "Batas permintaan Anthropic tercapai…" atau "sedang sibuk" | Coba lagi beberapa saat lagi. |
| Hasil muncul sekaligus di akhir, bukan bertahap | `/studio/ai` tidak boleh dikompres; pastikan `/etc/caddy/Caddyfile` masih sama dengan [`deploy/Caddyfile`](../../deploy/Caddyfile). |
| Badge **Mode uji** di **Pengaturan teknis**, jawaban selalu contoh | `AI_MOCK` ada di `.env` dan `SITE_URL` masih localhost/`.test`. Hapus `AI_MOCK` (dan isi `SITE_URL` dengan domain asli), lalu restart. |
| Semua tombol Bantu AI gagal dengan pesan "AI_MOCK=1 hanya untuk situs lokal" | `AI_MOCK` tertinggal di `.env` server. Hapus, lalu restart. |
| Email pesanan gagal dengan alasan "MAIL_MOCK hanya untuk situs lokal" | `MAIL_MOCK` tertinggal di `.env` server. Hapus, pastikan `SMTP_*` terisi, restart, lalu kirim ulang email dari detail pesanan. |

20 panggilan terakhir beserta status dan pesan galatnya ada di **Pengaturan** → **Panduan AI**.

## Studio menampilkan versi lama

Service worker Studio tidak pernah menyimpan halaman Studio, hanya halaman offline, manifest, dan ikon. Jadi data Studio selalu dari server; yang bisa "lama" adalah kode di tab yang sudah terbuka atau halaman offline.

**Penyebab dan perbaikan:**

1. **Tab atau aplikasi terpasang dibuka sejak sebelum update:** tombol gagal atau muncul galat. Muat ulang halaman. Untuk Studio yang dipasang di HP, tutup aplikasinya sepenuhnya lalu buka lagi.
2. **Halaman offline tampil padahal server hidup:** HP benar-benar tidak terhubung ke server (koneksi, DNS, atau server sedang di-update). Cek `https://example.com/api/health` dari browser HP.
3. **Halaman offline atau ikon tidak berubah setelah update:** isinya diperbarui paling lambat 6 jam setelah navigasi Studio berhasil. Jika file service worker atau halaman offline diubah tanpa menaikkan `VERSION` di `public/studio-sw.js`, versi lama bertahan: perbaiki di kode.
4. **Langkah terakhir:** hapus service worker. Di Chrome desktop: DevTools → Application → Service workers → Unregister. Di HP: setelan situs `example.com` → hapus data. **Peringatan:** menghapus data situs juga menghapus antrean ide offline. Pastikan badge "ide menunggu sinkron" sudah hilang dulu.

## Sertifikat HTTPS tidak terbit

**Penyebab yang mungkin:** DNS belum mengarah ke VPS, port 80 atau 443 tertutup (ufw atau firewall panel penyedia), proxy Cloudflare aktif, terlalu sering mencoba sehingga kena batas penerbit sertifikat.

**Cek:**

```bash
journalctl -u caddy -n 100 --no-pager | grep -iE "acme|certificate|challenge|error"
sudo ufw status
```

```powershell
Resolve-DnsName example.com
```

**Perbaikan:** perbaiki DNS atau port, matikan proxy Cloudflare (**DNS only**), lalu `sudo systemctl reload caddy`. Jika kena batas, tunggu sesuai pesan di log Caddy, jangan restart berulang-ulang.

## Disk penuh

Unggahan gagal, log berisi `ENOSPC`, PostgreSQL menolak menulis, backup gagal.

**Cek:** `df -h /` dan `sudo du -sh /srv/galeri/uploads /var/backups/galeri /srv/galeri/app/.next /var/lib/postgresql /var/log`.

**Perbaikan cepat:**

1. `sudo rm -rf /srv/galeri/app/.next/cache/images` (cache gambar, dibuat ulang otomatis).
2. Hapus beberapa file backup tertua di `/var/backups/galeri`, **setelah** memastikan salinannya ada di luar server.
3. `sudo journalctl --vacuum-time=30d`, `sudo apt clean`.
4. `sudo systemctl restart galeri`, cek `/api/health`.

Pencegahan: [Ruang disk](pemeliharaan.md#ruang-disk). Jangan pernah menghapus file di `/var/lib/postgresql`.

## Update rilis bermasalah

| Gejala | Perbaikan |
| --- | --- |
| `git merge --ff-only` menolak | `sudo -u galeri git status`. Ada perubahan lokal yang tidak sengaja → `sudo -u galeri git checkout -- <file>`. Riwayat bercabang (commit di laptop ditulis ulang) → periksa dulu, lalu `sudo -u galeri git reset --hard origin/master` (perubahan lokal di server hilang). |
| `npm ci` gagal `EACCES` | Ada file milik `root`: `sudo chown -R galeri:galeri /srv/galeri/app /srv/galeri/.npm`. |
| Build berhenti `Killed` atau `JavaScript heap out of memory` | Memori kurang: tambahkan swap ([Deploy langkah 1](deploy.md#1-server-dasar)), lalu build lagi. |
| Build gagal karena galat kode | Kembali ke rilis lama ([rollback](deploy.md#jika-update-gagal-rollback)), perbaiki di laptop. |
| Setelah update, banyak galat di log | [Rollback](deploy.md#jika-update-gagal-rollback), lalu periksa di laptop. |

## Terkait

- [Deploy ke VPS](deploy.md)
- [Checklist go-live](go-live.md)
- [Backup dan pemulihan](backup-pulihkan.md)
- [Pemeliharaan](pemeliharaan.md)
- [Tanya jawab pengguna](../panduan/15-tanya-jawab.md), [Keamanan](../teknis/keamanan.md), [Toko dan pembayaran](../teknis/toko-pembayaran.md), [Email](../teknis/email.md), [Asisten AI](../teknis/asisten-ai.md)
