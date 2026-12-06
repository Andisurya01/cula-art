# Checklist go-live

Urutan langkah dari server yang sudah terpasang sampai toko dibuka untuk pembeli. Centang satu per satu; setiap butir punya cara mengecek bahwa hasilnya benar.

Prasyarat go-live toko (dari [Fase 8](../FASE-8.md)): situs online dengan HTTPS, akun Midtrans production terverifikasi, dan halaman hukum sudah ditinjau pemilik. Pembelian domain, VPS, dan akun penyedia dilakukan pemilik sendiri. Kunci dan password hanya ditulis di `.env` server dan pengelola password, tidak pernah di chat, commit, atau screenshot.

Di semua perintah, `example.com` = domain asli. Blok `bash` dijalankan di server, blok `powershell` di laptop.

## 1. Domain dan DNS

- [ ] Domain final sudah dibeli (keputusan pemilik, lihat "Pertanyaan terbuka" di [PRD](../PRD.md)).
  - Cek: domain tampil aktif di panel registrar.
- [ ] Record `A` untuk `example.com` dan `www` mengarah ke IP VPS (tambah `AAAA` jika VPS punya IPv6).
  - Jika DNS memakai Cloudflare: set **DNS only** (awan abu-abu), bukan proxy. Aplikasi membaca IP pengunjung dari Caddy; lewat proxy Cloudflare semua pengunjung tampak ber-IP Cloudflare, sehingga batas login dan checkout per IP ikut terbagi ke semua orang.
  - Cek:

    ```powershell
    Resolve-DnsName example.com
    Resolve-DnsName www.example.com
    ```

    Keduanya menunjukkan IP VPS.

## 2. Server siap

- [ ] Langkah 1-10 di [Deploy](deploy.md) selesai: Node, PostgreSQL, aplikasi, systemd, Caddy, akun admin.
  - Cek: semua butir [Cek kesehatan](deploy.md#12-cek-kesehatan) lolos.
- [ ] HTTPS aktif, `http://` dan `www.` dialihkan ke `https://example.com`.
  - Cek:

    ```powershell
    curl.exe -sI http://example.com | Select-String "Location"
    curl.exe -sI https://www.example.com | Select-String "Location"
    curl.exe -sI https://example.com | Select-String "strict-transport|content-security"
    ```

    Dua baris `Location: https://example.com/…`, lalu header HSTS dan CSP.

## 3. Alamat situs produksi

- [ ] `.env` berisi `SITE_URL="https://example.com"`: https, domain utama (tanpa `www`), tanpa garis miring di akhir.
  - `SITE_URL` dipakai saat build, jadi setelah mengubahnya jalankan `sudo -u galeri npm run build` lalu `sudo systemctl restart galeri` (dari `/srv/galeri/app`).
  - Cek: `sudo grep '^SITE_URL=' /srv/galeri/app/.env` (nilai ini bukan rahasia), lalu `https://example.com/sitemap.xml` berisi alamat `https://example.com/…`, bukan `localhost`.
  - Cek: Studio → **Pengaturan** → **Toko** → **URL notifikasi Midtrans** menampilkan `https://example.com/api/pembayaran/midtrans`, tanpa peringatan "Alamat ini belum https publik".

## 4. Midtrans Sandbox

Sandbox = uji tanpa uang sungguhan. Toko diuji dengan Sandbox lewat domain dulu ([langkah 12](#12-nyalakan-toko-dan-uji-sandbox)), baru pindah ke Production ([langkah 13](#13-pindah-ke-midtrans-production)).

- [ ] Akun Midtrans dibuat sendiri di dashboard Midtrans. Ajukan verifikasi akun Production sekarang, karena prosesnya bisa makan waktu.
  - Cek: bisa masuk dashboard; status verifikasi terlihat di sana.
- [ ] Server Key **Sandbox** (berawalan `SB-Mid-server-`, dari dashboard Sandbox → Settings → Access Keys) ditulis di `.env` **saja**, bersama `MIDTRANS_IS_PRODUCTION="false"`, lalu `sudo systemctl restart galeri`. Client Key tidak dipakai.
  - Cek: Studio → **Pengaturan** → **Toko** → **Status konfigurasi**: "Pembayaran: siap" dengan badge **Sandbox**. Jika "belum siap", alasannya tertulis di sana (mis. kunci tidak cocok dengan mode).
- [ ] **Payment Notification URL** di dashboard Sandbox (Settings → Payment → Notification URL; nama menu bisa sedikit berbeda) diisi `https://example.com/api/pembayaran/midtrans`. Salin dari tombol **Salin** di kartu **Status konfigurasi**.
  - Cek: alamatnya terjangkau dari internet. Request kosong harus ditolak dengan 400, bukan 404 atau 502:

    ```powershell
    curl.exe -s -X POST https://example.com/api/pembayaran/midtrans -H "Content-Type: application/json" -d "{}"
    ```

    Hasil: `{"ok":false,"message":"Notifikasi tidak valid"}`. Notifikasi sungguhan dicek di langkah 12.
- [ ] Finish, Unfinish, dan Error Redirect URL **tidak perlu** diisi. Setiap transaksi mengirim alamat kembali sendiri (`https://example.com/pesanan/<token>`, halaman status pesanan), dan status di halaman itu selalu dicek ulang ke Midtrans. Jika dashboard mewajibkan isian, tulis `https://example.com`.
  - Cek: di langkah 12, setelah bayar, browser kembali ke halaman status pesanan.
- [ ] Server bisa menghubungi Midtrans.
  - Cek: `curl -sI https://api.sandbox.midtrans.com | head -1` menampilkan baris `HTTP/…` (kode apa pun), bukan timeout.

## 5. Email SMTP

- [ ] `.env` berisi `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `OWNER_EMAIL`, lalu restart.
  - Gmail: aktifkan verifikasi 2 langkah, buat *App password* (Akun Google → Keamanan → Sandi aplikasi), isi sebagai `SMTP_PASS`. Port 465 (TLS) atau 587 (STARTTLS).
  - `MAIL_FROM` sebaiknya alamat yang sama dengan `SMTP_USER` supaya tidak masuk spam.
  - `OWNER_EMAIL` = alamatmu sendiri; menerima pemberitahuan setiap pesanan dibayar.
  - Cek: Studio → **Pengaturan** → **Toko** → **Status konfigurasi**: "Email: siap" dengan badge **SMTP** (bukan **Mode uji**), dan "Email pemilik: terisi".
- [ ] Port SMTP keluar tidak diblokir penyedia VPS.
  - Cek: `nc -vz smtp.gmail.com 465` (atau port yang dipakai) menulis `succeeded`. Jika tertutup, minta penyedia VPS membukanya.
- [ ] Uji kirim ke alamat sendiri. Studio belum punya tombol email uji, jadi pakai perintah ini. Pengaturannya sama dengan `src/features/shop/email/mailer.ts`, email dikirim hanya ke `OWNER_EMAIL`, dan tidak ada nilai rahasia yang dicetak:

  ```bash
  cd /srv/galeri/app
  sudo -u galeri node --env-file=.env -e '
  const nodemailer = require("nodemailer");
  const port = Number(process.env.SMTP_PORT || "465");
  const smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  smtp.verify()
    .then(() => smtp.sendMail({ from: process.env.MAIL_FROM, to: process.env.OWNER_EMAIL,
      subject: "Uji SMTP server Galeri", text: "Email uji dari server. Abaikan." }))
    .then(() => console.log("Terkirim ke OWNER_EMAIL"))
    .catch((e) => { console.error("Gagal:", e.code || "galat", e.responseCode || ""); process.exit(1); });
  '
  ```

  - Cek: tercetak "Terkirim ke OWNER_EMAIL", dan email masuk ke kotak masuk (bukan spam). Kode galat (`EAUTH`, `ETIMEDOUT`, …) dijelaskan di [Pemecahan masalah](pemecahan-masalah.md#email-tidak-terkirim).

## 6. Mode uji mati

- [ ] `.env` server tidak berisi `AI_MOCK`, `PAYMENT_MOCK`, `MAIL_MOCK`, atau `MAIL_OUTBOX_DIR`, dan tidak ada `.env.local` atau `.env.production` di folder aplikasi.
  - Cek:

    ```bash
    sudo grep -E '^(AI_MOCK|PAYMENT_MOCK|MAIL_MOCK|MAIL_OUTBOX_DIR)=' /srv/galeri/app/.env || echo "aman: tanpa mode uji"
    ls -a /srv/galeri/app | grep '^\.env'      # hanya .env dan .env.example
    ```

  - Cek di Studio: **Pengaturan** → **Panduan AI** → **Pengaturan teknis** tanpa badge **Mode uji**; **Pengaturan** → **Toko**: badge Pembayaran bukan **Mode uji**, badge Email **SMTP**.

## 7. Profil publik

- [ ] Studio → **Pengaturan** → **Profil publik** lengkap: nama situs, tagline, bio, foto profil, kota, WhatsApp (`08…` atau `+62…`, disimpan sebagai `62…`), email kontak, handle Instagram/TikTok.
  - Kota dan minimal satu kontak (WhatsApp atau email) wajib: halaman hukum mengambilnya dari sini. Yang kosong dihitung sebagai penanda `[ISI: …]`.
  - Email kontak publik sebaiknya **berbeda** dari email akun admin (lihat [Deploy](deploy.md#10-akun-admin-pertama)).
  - Cek: `https://example.com/tentang` menampilkan profil dan kontak; tombol **Tanya karya ini** di detail karya membuka WhatsApp dengan judul karya dan tautan berdomain asli.

## 8. Halaman hukum

Isi halaman Syarat & Ketentuan, Kebijakan Privasi, dan Pengembalian ada di kode, jadi diubah di laptop lalu dirilis. Drafnya bukan nasihat hukum: pemilik wajib meninjaunya (boleh dengan bantuan ahli hukum).

- [ ] Setiap penanda `[ISI: …]` di `src/features/legal/content/syarat-ketentuan.ts`, `privasi.ts`, dan `pengembalian.ts` diganti keputusan sebenarnya. Isinya harus cocok dengan operasi nyata, misalnya:
  - kurir yang dipakai dan lama pengemasan;
  - penyedia server (penyedia VPS dan lokasinya) dan penyedia email;
  - lama penyimpanan backup: 14 hari di server (`KEEP_DAYS` di [Backup dan pemulihan](backup-pulihkan.md)) plus lama salinan di luar server;
  - lama penyimpanan pesanan. Aplikasi belum punya penghapusan otomatis pesanan lama (lihat [Pemeliharaan](pemeliharaan.md#pembersihan-data)), jadi jangan menjanjikan penghapusan yang belum bisa dilakukan.
- [ ] Rilis perubahan dengan aman:
  1. Di laptop, buka pratinjau draf di Studio lokal (`/studio/hukum/syarat-ketentuan`, `/studio/hukum/privasi`, `/studio/hukum/pengembalian`). Penanda yang tersisa tampil disorot.
  2. Cari sisa penanda. Baris komentar petunjuk di awal setiap file boleh tetap ada:

     ```powershell
     Select-String -Path "src\features\legal\content\*.ts" -Pattern "\[ISI"
     ```

  3. Jalankan `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`. Test `src/features/legal/documents.test.ts` masih mengharapkan draf (ada penanda `[ISI: …]`), jadi akan gagal setelah semua terisi: sesuaikan test itu di commit yang sama.
  4. Commit, push, lalu [update rilis](deploy.md#13-update-rilis) di server.
  - Cek: Studio → **Pengaturan** → **Toko** → kartu **Halaman hukum**: "Ketiga halaman sudah lengkap dan tampil untuk publik."
  - Cek: `https://example.com/syarat-ketentuan`, `/privasi`, dan `/pengembalian` menampilkan isi lengkap (bukan "sedang disiapkan") dan muncul di `sitemap.xml`.

## 9. Akun admin asli

- [ ] Satu akun admin, dibuat di server dengan `npm run admin:create` ([Deploy](deploy.md#10-akun-admin-pertama)), dengan 2FA aktif dan 10 kode pemulihan tersimpan di pengelola password. Akun uji `admin@galeri.test` hanya ada di `galeri_dev` laptop; jangan pernah menyalin database laptop ke server.
  - Cek (satu baris, email asli, `dua_fa` = `t`, `sisa_kode` = 10):

    ```bash
    sudo -u galeri psql -d galeri_prod -c 'SELECT email, "totpSecret" IS NOT NULL AS dua_fa, cardinality("recoveryCodeHashes") AS sisa_kode FROM "AdminUser";'
    ```

- [ ] Tidak ada data contoh atau data uji di produksi.
  - Cek (semua angka 0):

    ```bash
    sudo -u galeri psql -d galeri_prod <<'SQL'
    SELECT
      (SELECT count(*) FROM "Artwork" WHERE slug LIKE 'contoh-%')     AS karya_contoh,
      (SELECT count(*) FROM "Content" WHERE title LIKE '[Demo]%')     AS konten_demo,
      (SELECT count(*) FROM "Idea"    WHERE title LIKE '[Demo]%')     AS ide_demo,
      (SELECT count(*) FROM "Project" WHERE title LIKE '[Demo]%')     AS proyek_demo,
      (SELECT count(*) FROM "Order"   WHERE "buyerEmail" LIKE '%.test') AS pesanan_uji;
    SQL
    ```

- [ ] Studio → **Pengaturan** → **Akun & keamanan** → **Sesi aktif** hanya berisi perangkatmu sendiri.

## 10. Zona ongkir

- [ ] Studio → **Pengaturan** → **Toko** → zona ongkir mencakup semua provinsi yang mau dilayani, dengan tarif per pesanan (0 = gratis ongkir). Provinsi tanpa zona tidak bisa checkout.
  - Cek: kartu zona tidak menampilkan "Belum ada zona aktif". Setelah toko menyala (langkah 12), memilih provinsi di `/checkout` langsung menampilkan ongkir.

## 11. Backup aktif

- [ ] Backup harian terpasang, salinan di luar server berjalan, dan uji pulihkan sudah dilakukan sekali. Langkahnya di [Backup dan pemulihan](backup-pulihkan.md).
  - Cek: `ls -lh /var/backups/galeri` berisi `db-<tanggal>.dump.age` dan `uploads-<tanggal>.tar.gz.age` hari ini; file yang sama ada di salinan luar server; [uji pulihkan](backup-pulihkan.md#uji-pulihkan-berkala) lolos.
- [ ] Di pengelola password: salinan isi `.env`, kunci privat age, 10 kode pemulihan 2FA, password database, dan akses SSH.

## 12. Nyalakan toko dan uji Sandbox

- [ ] Studio → **Pengaturan** → **Toko** siap: kartu **Halaman hukum** lengkap, ada zona aktif, "Pembayaran: siap" (**Sandbox**), "Email: siap", "Email pemilik: terisi".
- [ ] **Batas waktu bayar (menit)** sesuai keinginan (15-1.440, default 60). Selama batas ini karya berstatus Dipesan.
- [ ] Nyalakan **Toko aktif**, lalu **Simpan**.
  - Cek: badge **Aktif**. Di Galeri muncul ikon keranjang di header, kolom **Informasi** di footer, dan tombol **Beli** di karya yang Terbit, Tersedia, menampilkan harga, dan berharga di atas 0.
- [ ] Uji satu pembelian Sandbox lewat domain, dari HP:
  1. Siapkan karya uji (mis. judul "Uji toko", harga kecil, **Tampilkan harga di Galeri** aktif), lalu **Terbitkan**.
  2. Beli dengan nama, email, dan WhatsApp milikmu sendiri.
  3. Di halaman bayar Midtrans Sandbox, pilih metode yang nanti bisa di-refund di dashboard (mis. kartu kredit uji atau e-wallet/QRIS), lalu selesaikan dengan simulator Midtrans Sandbox.
  - Cek: browser kembali ke halaman status pesanan dengan status **Dibayar**; email "Pesanan dibuat" dan "Pembayaran diterima" masuk ke emailmu, dan pemberitahuan pesanan dibayar masuk ke `OWNER_EMAIL`; pesanan muncul di Studio → **Pesanan** dengan entri linimasa "Midtrans: …"; riwayat notifikasi di dashboard Sandbox menunjukkan HTTP 200.
- [ ] (Opsional) Uji pengiriman: di detail pesanan tekan **Proses**, lalu **Kirim** dengan kurir dan nomor resi contoh, lalu **Tandai dikirim**.
  - Cek: email "Pesanan dikirim" masuk, dan halaman status pesanan menampilkan kurir dan nomor resi.
- [ ] Tutup pesanan uji dengan cara yang sama seperti [panduan Toko dan Pesanan](../panduan/12-toko-pesanan.md#langkah-uji-pesanan-sendiri): refund di dashboard Midtrans Sandbox, lalu di Studio → **Pesanan** → detail pesanan → **Tandai dikembalikan dananya** → **Tandai dikembalikan**. Pesanan yang sudah dibayar tidak bisa dibatalkan.
  - Cek: status **Dana dikembalikan**. Karya uji tetap **Terjual** dan karya terjual tidak bisa dihapus: buka karya uji di Studio → **Karya**, lalu tekan **Arsipkan**.
- [ ] (Opsional) Uji kedaluwarsa: checkout tanpa membayar, tunggu lewat batas bayar + 10 menit, lalu buka **Pesanan** di Studio.
  - Cek: status **Kedaluwarsa**, karya kembali **Tersedia**, email "Pesanan kedaluwarsa" masuk.

## 13. Pindah ke Midtrans Production

- [ ] Akun Midtrans Production sudah terverifikasi dan metode bayar yang diinginkan aktif.
  - Cek: dashboard Production tidak menampilkan status verifikasi yang tertunda.
- [ ] Tidak ada pesanan Sandbox yang masih **Menunggu pembayaran** (Studio → **Pesanan**). Pesanan Sandbox yang tersisa akan kedaluwarsa sendiri setelah pindah mode.
- [ ] Server Key **Production** (berawalan `Mid-server-`, tanpa `SB-`) ditulis di `.env` saja, `MIDTRANS_IS_PRODUCTION="true"`, lalu `sudo systemctl restart galeri`.
  - Cek: **Status konfigurasi**: "Pembayaran: siap" dengan badge **Produksi**; peringatan "Pembayaran mode Sandbox" di kartu **Toko** hilang.
- [ ] **Payment Notification URL** diisi juga di dashboard **Production** (diatur terpisah dari Sandbox): `https://example.com/api/pembayaran/midtrans`.
  - Cek: `curl -sI https://api.midtrans.com | head -1` dari server menampilkan baris `HTTP/…`.
- [ ] (Opsional, keputusan pemilik) Satu transaksi dengan uang sungguhan: karya uji bernominal kecil, bayar dengan metode yang bisa di-refund, lalu refund di dashboard Production, **Tandai dikembalikan dananya** di Studio, dan arsipkan karya uji. Biaya transaksi Midtrans bisa tidak ikut kembali.
  - Cek: sama seperti uji Sandbox di langkah 12, tetapi badge **Produksi**.

## 14. Cek akhir

- [ ] Kesehatan server: semua butir [Cek kesehatan](deploy.md#12-cek-kesehatan) lolos setelah semua perubahan di atas.
- [ ] Dari HP lewat domain: Beranda, Katalog, Detail, Tentang, Keranjang, Checkout, dan ketiga halaman hukum nyaman dibaca.
- [ ] `https://example.com/studio` dalam keadaan logout diarahkan ke `/masuk`.
- [ ] Asisten AI (jika dipakai): **Pengaturan** → **Panduan AI** menampilkan "Kunci API: terpasang", panduan sudah diisi, **Batas biaya per bulan** dan **Batas panggilan per hari** sudah diatur, **AI aktif** dinyalakan, lalu satu tombol Bantu AI dicoba. Batas pengeluaran bulanan di Anthropic Console juga dipasang sebagai pengaman kedua.
- [ ] Tautan di bio TikTok/Instagram diganti ke domain baru.
- [ ] (Opsional) Daftarkan `https://example.com/sitemap.xml` di Google Search Console, dan cek data terstruktur detail karya yang bisa dibeli (`VisualArtwork` + `Product`) dengan Rich Results Test.
- [ ] Rutinitas mingguan dan bulanan di [Pemeliharaan](pemeliharaan.md) sudah dijadwalkan.

## Terkait

- [Deploy ke VPS](deploy.md)
- [Backup dan pemulihan](backup-pulihkan.md)
- [Pemecahan masalah](pemecahan-masalah.md)
- [Toko dan Pesanan (panduan pengguna)](../panduan/12-toko-pesanan.md), [Toko dan pembayaran (teknis)](../teknis/toko-pembayaran.md), [Email](../teknis/email.md), [Variabel lingkungan](../teknis/variabel-lingkungan.md)
- Keputusan toko S1-S15: [Fase 8](../FASE-8.md#keputusan-teknis)
