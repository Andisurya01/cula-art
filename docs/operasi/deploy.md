# Deploy ke VPS

Panduan memasang Galeri & Studio Karya di satu VPS Ubuntu dari nol, lalu memperbarui rilis dengan aman. Pembelian domain, VPS, dan pembuatan akun penyedia (Midtrans, Anthropic, email) dilakukan pemilik sendiri.

> Status (Des 2026): aplikasi belum pernah di-deploy. Langkah di sini sudah dicocokkan dengan kode dan file di [`deploy/`](../../deploy), tetapi belum dijalankan di server sungguhan. Catat perbedaan yang ditemukan saat deploy pertama di halaman ini.

Setelah server jalan, lanjutkan ke [Checklist go-live](go-live.md) sebelum toko dibuka.

Di semua perintah:

- `example.com` = domain asli, `<ip-vps>` = alamat IP server, `<user-ssh>` = user SSH kamu (yang punya `sudo`).
- `<isi-sendiri>` = nilai rahasia yang kamu buat sendiri. Jangan pernah menempelkannya di chat atau commit.
- Blok `bash` dijalankan di server lewat SSH, blok `powershell` di laptop Windows.

## Gambaran

```mermaid
flowchart TD
  V["Pengunjung dan pemilik"] -->|"HTTPS :443"| C["Caddy<br/>sertifikat otomatis, HSTS, kompresi"]
  MT["Midtrans"] -->|"notifikasi POST /api/pembayaran/midtrans"| C
  C -->|"127.0.0.1:3000"| N["Next.js (next start)<br/>systemd galeri.service, user galeri"]
  N --> P[("PostgreSQL 18<br/>galeri_prod, hanya localhost")]
  N --> U["/srv/galeri/uploads<br/>foto, di luar folder aplikasi"]
  N -->|"HTTPS keluar"| X["Anthropic API, Midtrans API, server SMTP"]
  B["galeri-backup harian 02.30 WIB"] --> P
  B --> U
  B --> D["/var/backups/galeri<br/>14 hari, terenkripsi"]
  D --> O["Salinan di luar server"]
```

| Apa | Lokasi di server |
| --- | --- |
| Kode aplikasi (folder rilis) | `/srv/galeri/app`, hasil `git clone`, milik user `galeri` |
| `.env` produksi | `/srv/galeri/app/.env` (mode 600) |
| Foto unggahan (`UPLOAD_DIR`) | `/srv/galeri/uploads`, di luar folder aplikasi supaya update kode tidak menyentuhnya |
| Service aplikasi | `/etc/systemd/system/galeri.service`, salinan [`deploy/galeri.service`](../../deploy/galeri.service) |
| Konfigurasi Caddy | `/etc/caddy/Caddyfile`, salinan [`deploy/Caddyfile`](../../deploy/Caddyfile) |
| Skrip backup | `/usr/local/bin/galeri-backup`, salinan [`deploy/galeri-backup.sh`](../../deploy/galeri-backup.sh) |
| Database | `galeri_prod`, role `galeri` |
| Log | `journalctl -u galeri` (aplikasi), `/var/log/caddy/galeri.log` (akses) |

## Yang disiapkan pemilik

| Hal | Rekomendasi |
| --- | --- |
| Domain | Nama final (lihat "Pertanyaan terbuka" di [PRD](../PRD.md)). Record DNS diatur di [go-live](go-live.md#1-domain-dan-dns). |
| VPS | Ubuntu 24.04 LTS, region Singapura atau Jakarta, minimal 1 vCPU, 2 GB RAM (build Next.js butuh memori), 25 GB disk. |
| Akses | Login SSH dengan key, bukan password. Simpan IP, user, dan key di pengelola password. |
| Repo | Kode sudah di-commit dan di-push ke repo Git privat (cabang `master`). Server menarik kode dengan *deploy key* read-only. |
| Akun layanan | Bisa menyusul sebelum go-live: kunci Anthropic, akun Midtrans (mulai Sandbox), app password email. |

## 1. Server dasar

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y git curl ufw unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades   # pilih Yes

# Firewall: hanya SSH dan web yang boleh masuk. Koneksi keluar tetap bebas.
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

Matikan login SSH dengan password. **Pastikan login dengan key sudah berhasil dulu.** Image cloud Ubuntu sering membawa file di `/etc/ssh/sshd_config.d/` yang menyalakan password lagi, jadi pakai file sendiri dengan nama yang dibaca paling awal:

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/00-galeri.conf
sudo sshd -t && sudo systemctl reload ssh
sudo sshd -T | grep -i passwordauthentication    # harus: passwordauthentication no
```

User aplikasi tanpa shell login, dan folder unggahan:

```bash
sudo useradd --system --create-home --home-dir /srv/galeri --shell /usr/sbin/nologin galeri
sudo install -d -o galeri -g galeri -m 750 /srv/galeri/uploads
```

Zona waktu server boleh tetap UTC; aplikasi menghitung WIB sendiri.

Opsional untuk VPS 2 GB: swap 2 GB supaya `npm run build` tidak kehabisan memori.

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

## 2. Node.js 24 LTS

Node 20 sudah melewati masa dukungan (April 2026). Pakai Node 24 LTS di server.

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v24.x
```

## 3. PostgreSQL 18

Versi sama dengan development (backup dari server bisa dipulihkan di laptop).

```bash
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-18
```

Buat password database. Pakai hex supaya aman ditulis di `DATABASE_URL` (karakter `+`, `/`, `=` dari base64 merusak URL):

```bash
openssl rand -hex 24      # salin ke pengelola password
```

Buat role dan database. Password diketik di prompt, jadi tidak tersimpan di riwayat shell:

```bash
sudo -u postgres createuser --login --pwprompt galeri
sudo -u postgres createdb --owner=galeri --encoding=UTF8 --template=template0 galeri_prod
```

Akses lokal saja: PostgreSQL bawaan hanya mendengar di localhost. Biarkan begitu, dan jangan buka port 5432 di `ufw`.

```bash
sudo ss -ltnp | grep 5432                      # hanya 127.0.0.1:5432 dan [::1]:5432
sudo -u galeri psql -h localhost -d galeri_prod -c 'SELECT 1'   # minta password, lalu tampil 1
```

## 4. Caddy

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

Caddyfile dipasang di [langkah 9](#9-caddy-dan-https), setelah aplikasi jalan.

## 5. Kode aplikasi

```bash
# Deploy key read-only untuk repo privat
sudo -u galeri install -d -m 700 /srv/galeri/.ssh
sudo -u galeri ssh-keygen -t ed25519 -N "" -C "galeri-vps" -f /srv/galeri/.ssh/id_ed25519
sudo cat /srv/galeri/.ssh/id_ed25519.pub
#   → tempel di GitHub: repo → Settings → Deploy keys → Add (tanpa izin tulis)

sudo -u galeri git clone git@github.com:<akun>/<repo>.git /srv/galeri/app   # jawab "yes" untuk sidik jari GitHub
```

`/srv/galeri/app` adalah folder rilis: isinya hanya kode, hasil build, dan `.env`. Foto ada di `/srv/galeri/uploads`, jadi folder rilis boleh dihapus dan di-clone ulang tanpa kehilangan data.

## 6. File `.env` produksi

Arti setiap variabel ada di [Variabel lingkungan](../teknis/variabel-lingkungan.md). Di sini hanya yang perlu diisi di server.

1. Buat file kosong dengan izin yang benar, lalu buka dengan editor (isinya tidak masuk riwayat shell):

   ```bash
   sudo install -m 600 -o galeri -g galeri /dev/null /srv/galeri/app/.env
   sudo nano /srv/galeri/app/.env
   ```

2. Tempel templat ini, lalu ganti setiap `<isi-sendiri>`:

   ```dotenv
   DATABASE_URL="postgresql://galeri:<isi-sendiri>@localhost:5432/galeri_prod?schema=public"
   UPLOAD_DIR="/srv/galeri/uploads"
   SITE_URL="https://example.com"
   ANTHROPIC_API_KEY="<isi-sendiri>"
   MIDTRANS_SERVER_KEY="<isi-sendiri>"
   MIDTRANS_IS_PRODUCTION="false"
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="465"
   SMTP_USER="<alamat-pengirim>"
   SMTP_PASS="<isi-sendiri>"
   MAIL_FROM="Nama Galeri <alamat-pengirim>"
   OWNER_EMAIL="<alamat-kamu>"
   ```

3. Simpan (Ctrl+O, Enter, Ctrl+X). Simpan juga salinan utuh isinya di pengelola password: `.env` tidak ikut backup harian (lihat [Backup dan pemulihan](backup-pulihkan.md)).
4. Cek nama variabel tanpa menampilkan nilainya:

   ```bash
   sudo grep -oE '^[A-Z_]+=' /srv/galeri/app/.env
   ```

Aturan `.env` produksi:

- **Jangan pernah** isi `AI_MOCK`, `PAYMENT_MOCK`, `MAIL_MOCK`, atau `MAIL_OUTBOX_DIR`. Itu mode uji lokal. Ketiganya diblokir otomatis jika `SITE_URL` bukan localhost/`.test`. Akibatnya pembayaran, tombol Bantu AI, atau email pembeli menolak bekerja sampai variabelnya dihapus, dan Pengaturan menampilkan peringatan.
- `DATABASE_URL_TEST` tidak dibutuhkan di server.
- Hanya satu file `.env`. Jangan menyalin `.env.local` dari laptop: Next.js membacanya juga dan nilainya **menang** atas `.env`.
- Midtrans dimulai dengan kunci Sandbox (`SB-Mid-server-…`) dan `MIDTRANS_IS_PRODUCTION="false"`. Pindah ke Production mengikuti [go-live](go-live.md#13-pindah-ke-midtrans-production).
- Kunci boleh menyusul (AI, Midtrans, SMTP). Tanpa kunci, fitur itu menampilkan "belum diatur" dan aplikasi tetap jalan.
- `SITE_URL` dipakai saat build (sitemap, Open Graph) dan saat jalan (tautan email, URL notifikasi Midtrans). Mengubahnya butuh build ulang. Variabel lain cukup `sudo systemctl restart galeri`.

## 7. Build pertama dan migrasi

```bash
cd /srv/galeri/app
sudo -u galeri npm ci                       # juga prisma generate (postinstall)
sudo -u galeri npx prisma migrate deploy    # semua migrasi ke galeri_prod
sudo -u galeri npx prisma migrate status    # "Database schema is up to date!"
sudo -u galeri npx prisma db seed           # pilar, format, hook, checklist, pengaturan default (aman diulang)
sudo -u galeri npm run build                # butuh database jalan (halaman Galeri di-prerender)
```

Yang perlu diketahui:

- `npm ci` harus memasang devDependencies juga (`prisma`, `tsx`, TypeScript, Tailwind), karena build, migrasi, seed, dan skrip `admin:*` membutuhkannya. Jangan set `NODE_ENV=production` di shell saat `npm ci`.
- Seed tidak membuat akun admin dan tidak membuat data contoh.
- Jangan menjalankan `scripts/demo-*.ts` atau `npm run ai:eval` di server. Skrip data contoh hanya menolak jalan bila `NODE_ENV=production`, dan shell SSH tidak menyetelnya.

## 8. Service systemd

```bash
sudo cp /srv/galeri/app/deploy/galeri.service /etc/systemd/system/galeri.service
sudo systemctl daemon-reload
sudo systemctl enable --now galeri
sudo systemctl status galeri --no-pager
curl -s http://127.0.0.1:3000/api/health    # {"ok":true,"database":"ok"}
```

Isi penting [`deploy/galeri.service`](../../deploy/galeri.service):

- menjalankan `next start` langsung dengan node, sebagai user `galeri`, hanya di `127.0.0.1:3000` (dari luar hanya lewat Caddy);
- `Restart=on-failure`, `MemoryMax=1G`;
- sistem berkas read-only (`ProtectSystem=strict`) kecuali `ReadWritePaths=/srv/galeri/uploads /srv/galeri/app/.next`. Jika `UPLOAD_DIR` dipindah, ubah baris ini juga.

`.env` hanya dibaca saat start. Setelah mengubahnya: `sudo systemctl restart galeri`.

## 9. Caddy dan HTTPS

DNS harus sudah mengarah ke VPS supaya sertifikat terbit (lihat [go-live](go-live.md#1-domain-dan-dns)).

```bash
sudo cp /srv/galeri/app/deploy/Caddyfile /etc/caddy/Caddyfile
sudo sed -i 's/namaanda\.com/example.com/g' /etc/caddy/Caddyfile   # ganti example.com dengan domain asli
sudo install -d -o caddy -g caddy /var/log/caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Isi penting [`deploy/Caddyfile`](../../deploy/Caddyfile):

- HTTPS otomatis (Let's Encrypt) dan diperpanjang sendiri; `http://` dan `www.` dialihkan ke `https://example.com`;
- header HSTS (hanya di Caddy, supaya development lokal lewat http tetap jalan); CSP, `X-Frame-Options`, dan `Referrer-Policy` datang dari `next.config.ts`;
- kompresi zstd/gzip, kecuali `/studio/ai` (hasil AI dialirkan bertahap);
- ukuran body maks. 20 MB: foto maks. 15 MB plus overhead. Aplikasi sendiri menolak foto di atas 15 MB;
- `reverse_proxy 127.0.0.1:3000`. Caddy menulis ulang `X-Forwarded-For` dengan IP pengunjung, yang dipakai pembatasan login dan checkout per IP;
- log akses JSON di `/var/log/caddy/galeri.log` (10 MiB × 5 file).

Cek dari laptop:

```powershell
curl.exe -sI https://example.com | Select-String "strict-transport|content-security|x-frame|referrer"
curl.exe -s https://example.com/api/health
curl.exe -s https://example.com/robots.txt
```

## 10. Akun admin pertama

```bash
cd /srv/galeri/app
sudo -u galeri npm run admin:create
```

Skrip menanyakan email dan password. Lalu dari laptop:

1. Buka `https://example.com/masuk`, masuk dengan email + password.
2. Pindai QR dengan aplikasi authenticator.
3. **Simpan 10 kode pemulihan** di pengelola password (atau cetak).

Aturan:

- Studio hanya untuk satu pemilik: `admin:create` menolak jika sudah ada akun.
- **Email admin sebaiknya berbeda dari email kontak publik** (Pengaturan → **Profil publik**). Siapa pun yang tahu email admin bisa sengaja salah password 5× tiap 15 menit dan membuat login terkunci; email yang tidak dipublikasikan menutup celah itu.
- Darurat (HP hilang, lupa password, terkunci): lihat [Pemecahan masalah](pemecahan-masalah.md#tidak-bisa-login-ke-studio).

## 11. Backup harian

Pasang sebelum data asli masuk: [Backup dan pemulihan](backup-pulihkan.md#pasang-backup-harian).

## 12. Cek kesehatan

Setelah pasang pertama dan setelah setiap update:

```bash
systemctl is-active galeri caddy postgresql      # tiga baris "active"
curl -s http://127.0.0.1:3000/api/health         # {"ok":true,"database":"ok"}
cd /srv/galeri/app && sudo -u galeri npx prisma migrate status   # "Database schema is up to date!"
journalctl -u galeri -n 50 --no-pager            # tanpa error berulang
```

`/api/health` menjawab 200 jika aplikasi dan database siap, 503 tanpa detail jika database tidak bisa dihubungi.

Dari browser:

- `https://example.com/studio` dalam keadaan logout diarahkan ke `/masuk`.
- Unggah satu foto di Studio → **Karya** (memastikan `UPLOAD_DIR` bisa ditulis), lalu hapus lagi jika hanya uji.
- `https://example.com/sitemap.xml` memakai domain asli, bukan `localhost`.

## 13. Update rilis

Update = menarik kode baru dari GitHub, memasang dependensi, migrasi, build, lalu start lagi. Aplikasi berhenti sekitar 3-5 menit: Galeri menampilkan error 502 dari Caddy, Studio yang terpasang di HP menampilkan halaman offline.

### Sebelum update

Di laptop:

1. `npm run lint`, `npm run typecheck`, `npm run test`, dan `npm run build` lolos.
2. Commit dan push ke `master`.
3. Catat apakah rilis ini menambah migrasi (`prisma/migrations/`), variabel baru (`.env.example`), atau mengubah file di `deploy/`.

Pilih waktu sepi. Jika toko aktif, buka Studio → **Pesanan** dan pastikan tidak ada pesanan **Menunggu pembayaran** yang baru dibuat. Notifikasi Midtrans yang datang saat aplikasi berhenti dikirim ulang oleh Midtrans, dan status pesanan juga dicek ulang saat Studio dibuka, jadi pembayaran tidak hilang.

### Langkah update di server

1. Simpan salinan database sebelum migrasi (satu file, ditimpa setiap update; peringatan "could not change directory" dari `sudo -u postgres` boleh diabaikan):

   ```bash
   sudo install -d -m 700 /var/backups/galeri-pra-update
   sudo -u postgres pg_dump --format=custom --no-owner galeri_prod | sudo tee /var/backups/galeri-pra-update/db.dump > /dev/null
   sudo ls -lh /var/backups/galeri-pra-update/
   ```

2. Tandai rilis yang sedang jalan, lalu lihat yang akan berubah:

   ```bash
   cd /srv/galeri/app
   sudo -u galeri git tag -f rilis-sebelumnya
   sudo -u galeri git fetch
   sudo -u galeri git log --oneline HEAD..origin/master
   sudo -u galeri git diff --stat HEAD origin/master -- prisma/migrations .env.example deploy package.json
   ```

3. Jika ada variabel baru di `.env.example`, tambahkan ke `/srv/galeri/app/.env` dulu (`sudo nano`).
4. Hentikan aplikasi, pasang kode baru, migrasi, dan build:

   ```bash
   sudo systemctl stop galeri
   sudo -u galeri git merge --ff-only origin/master
   sudo -u galeri npm ci
   sudo -u galeri npx prisma migrate deploy
   sudo -u galeri npm run build
   ```

5. Jika `deploy/galeri.service` berubah: `sudo cp deploy/galeri.service /etc/systemd/system/ && sudo systemctl daemon-reload`. Jika `deploy/Caddyfile` berubah: ulangi [langkah 9](#9-caddy-dan-https).
6. Jalankan lagi dan cek:

   ```bash
   sudo systemctl start galeri
   curl -s http://127.0.0.1:3000/api/health
   journalctl -u galeri -n 50 --no-pager
   ```

7. Buka Galeri dan Studio di browser. Tab Studio yang terbuka sejak sebelum update perlu dimuat ulang (kode lama di browser tidak cocok dengan server baru).

### Jika update gagal: rollback

Pilih sesuai keadaan.

**A. Build gagal atau aplikasi error, dan tidak ada migrasi baru** (atau migrasinya hanya menambah tabel/kolom):

```bash
sudo systemctl stop galeri
cd /srv/galeri/app
sudo -u galeri git checkout rilis-sebelumnya
sudo -u galeri npm ci
sudo -u galeri npm run build
sudo systemctl start galeri
curl -s http://127.0.0.1:3000/api/health
```

Server sekarang di rilis lama (HEAD terlepas dari cabang). Perbaiki di laptop, push, lalu `sudo -u galeri git checkout master` sebelum update berikutnya.

**B. Migrasi baru sudah jalan dan kode lama tidak cocok dengan skemanya** (kolom diganti nama atau dihapus). Prisma tidak punya migrasi mundur. Dua pilihan:

1. **Perbaiki maju (disarankan):** perbaiki di laptop, push, update lagi.
2. **Kembali ke salinan pra-update:** pulihkan `/var/backups/galeri-pra-update/db.dump` dengan langkah [Pulihkan database](backup-pulihkan.md#pulihkan-database), lalu jalankan langkah A. Perubahan data sejak aplikasi start lagi ikut hilang.

**Migrasi gagal di tengah jalan:** lihat [Pemecahan masalah](pemecahan-masalah.md#migrasi-gagal).

## Terkait

- [Checklist go-live](go-live.md)
- [Backup dan pemulihan](backup-pulihkan.md)
- [Pemeliharaan](pemeliharaan.md)
- [Pemecahan masalah](pemecahan-masalah.md)
- [Variabel lingkungan](../teknis/variabel-lingkungan.md), [Skrip](../teknis/skrip.md), [Keamanan](../teknis/keamanan.md)
- Keputusan deploy: [Fase 2](../FASE-2.md#hasil-dan-keputusan-implementasi), toko: [Fase 8](../FASE-8.md#hasil-dan-keputusan-implementasi-3-des-2026)
