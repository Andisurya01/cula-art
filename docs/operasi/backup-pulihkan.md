# Backup dan pemulihan

Cara memasang backup harian di server, menyimpan salinannya di luar server, menguji pemulihan secara berkala, dan memulihkan data saat benar-benar dibutuhkan. Backup yang belum pernah diuji pulihkan belum bisa dianggap backup.

Di semua perintah: `<ip-vps>` = IP server, `<user-ssh>` = user SSH kamu, `age1<kunci-publik>` = kunci publik age (lihat di bawah). Blok `bash` dijalankan di server, blok `powershell` di laptop.

## Apa yang dibackup

| Apa | Isi | Cara |
| --- | --- | --- |
| Database `galeri_prod` | Semua data Studio, Galeri, pesanan (termasuk data pembeli), pengaturan, dan akun admin (hash password, secret 2FA) | `pg_dump` format custom, harian, terenkripsi |
| Folder `UPLOAD_DIR` (`/srv/galeri/uploads`) | Foto karya, foto progres, foto profil, salinan foto di pesanan | `tar.gz`, harian, terenkripsi |
| `.env` produksi | Password database, kunci Anthropic, Server Key Midtrans, password SMTP | **Tidak** ikut backup harian. Simpan salinan isinya di pengelola password dan perbarui setiap kali berubah. |
| Kunci privat age, 10 kode pemulihan 2FA, akses SSH | Kunci untuk membuka backup dan server | Pengelola password |

Yang tidak perlu dibackup: kode (ada di GitHub), `node_modules` dan `.next` (dibuat ulang oleh `npm ci` dan `npm run build`), konfigurasi Caddy dan systemd (ada di [`deploy/`](../../deploy)).

## Kunci enkripsi (age)

Backup berisi hash password, secret 2FA, dan data pembeli, jadi dienkripsi dengan [age](https://github.com/FiloSottile/age) sebelum disimpan. Kunci dibuat di laptop; server hanya memegang kunci publik, sehingga server yang dibobol tidak bisa membuka backup lamanya sendiri.

```powershell
winget install --id FiloSottile.age
age-keygen -o "$env:USERPROFILE\galeri-backup-age.txt"
```

1. `age-keygen` mencetak `Public key: age1…`. Itu kunci publik untuk server.
2. Simpan isi file `galeri-backup-age.txt` (kunci privat, berawalan `AGE-SECRET-KEY-`) di pengelola password. **Tanpa kunci ini backup tidak bisa dibuka.**
3. Simpan file itu di folder laptop yang tidak disinkronkan ke layanan cloud, atau hapus dan buat lagi dari pengelola password saat dibutuhkan.

## Pasang backup harian

Skrip backup: [`deploy/galeri-backup.sh`](../../deploy/galeri-backup.sh). Urutannya:

1. `pg_dump --format=custom` database ke `db-<tanggal>.dump`, lalu cek dump bisa dibaca (`pg_restore --list`);
2. `tar.gz` folder unggahan ke `uploads-<tanggal>.tar.gz`;
3. jika `AGE_RECIPIENT` diisi: enkripsi keduanya menjadi `*.age` dan hapus versi terbukanya;
4. rotasi: hapus file `db-*` dan `uploads-*` yang lebih tua dari `KEEP_DAYS` hari;
5. izin file 640 dengan grup `BACKUP_GROUP` (untuk user yang menarik salinan).

| Variabel | Default | Arti |
| --- | --- | --- |
| `DB_NAME` | `galeri_prod` | Database yang di-dump |
| `UPLOAD_DIR` | `/srv/galeri/uploads` | Folder foto |
| `DEST` | `/var/backups/galeri` | Tujuan backup |
| `KEEP_DAYS` | `14` | Lama simpan di server (hari) |
| `BACKUP_GROUP` | `root` | Grup yang boleh membaca backup |
| `AGE_RECIPIENT` | kosong | Kunci publik age; kosong = **tanpa enkripsi** |

Pasang dan coba sekali:

```bash
sudo apt install -y age
sudo groupadd --system galeri-backup
sudo cp /srv/galeri/app/deploy/galeri-backup.sh /usr/local/bin/galeri-backup
sudo chmod 750 /usr/local/bin/galeri-backup
sudo BACKUP_GROUP=galeri-backup AGE_RECIPIENT=age1<kunci-publik> /usr/local/bin/galeri-backup
sudo ls -lh /var/backups/galeri          # db-<tanggal>.dump.age, uploads-<tanggal>.tar.gz.age
```

Ruang disk: foto disalin **utuh setiap hari**, jadi backup memakai kira-kira `KEEP_DAYS + 1` kali (ukuran database + ukuran foto). Cek dengan `sudo du -sh /srv/galeri/uploads /var/backups/galeri`. Jika disk mulai sempit, kecilkan `KEEP_DAYS` (mis. 7) di jadwal di bawah; salinan di laptop tetap menyimpan lebih lama.

### Jadwal dengan cron

Pilih **satu**: cron (bawaan rencana awal) atau systemd timer. Setiap hari 02.30 WIB (= 19.30 UTC; jam server UTC):

```bash
echo '30 19 * * * root BACKUP_GROUP=galeri-backup AGE_RECIPIENT=age1<kunci-publik> /usr/local/bin/galeri-backup >> /var/log/galeri-backup.log 2>&1' | sudo tee /etc/cron.d/galeri-backup
```

Untuk mengubah lama simpan, tambahkan `KEEP_DAYS=7` sebelum `/usr/local/bin/galeri-backup` di baris itu.

### Alternatif: systemd timer

Kelebihannya: log masuk journal, dan jadwal yang terlewat (server mati pukul 02.30) dijalankan saat server hidup lagi.

```bash
sudo tee /etc/systemd/system/galeri-backup.service > /dev/null <<'EOF'
[Unit]
Description=Backup harian Galeri (database + foto)
After=postgresql.service

[Service]
Type=oneshot
Environment=BACKUP_GROUP=galeri-backup
Environment=AGE_RECIPIENT=age1<kunci-publik>
ExecStart=/usr/local/bin/galeri-backup
EOF

sudo tee /etc/systemd/system/galeri-backup.timer > /dev/null <<'EOF'
[Unit]
Description=Jadwal backup harian Galeri

[Timer]
OnCalendar=*-*-* 02:30:00 Asia/Jakarta
Persistent=true

[Install]
WantedBy=timers.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now galeri-backup.timer
systemctl list-timers galeri-backup.timer        # jadwal berikutnya
sudo systemctl start galeri-backup.service       # coba sekarang
journalctl -u galeri-backup -n 20 --no-pager     # "Backup <tanggal> selesai: …"
```

Jika memakai timer, hapus `/etc/cron.d/galeri-backup` supaya backup tidak jalan dua kali.

## Salinan di luar server

**Wajib.** Backup di disk yang sama ikut hilang jika VPS rusak, dihapus, atau akunnya bermasalah. Pilih satu (keputusan pemilik).

### A. Ditarik ke laptop

Tanpa layanan tambahan; hanya jalan saat laptop menyala. Pakai user server khusus tanpa `sudo`, supaya kunci SSH tanpa passphrase di laptop hanya bisa membaca backup terenkripsi.

1. Di laptop, buat kunci SSH khusus (tekan Enter dua kali saat ditanya passphrase):

   ```powershell
   ssh-keygen -t ed25519 -C "tarik-backup-galeri" -f "$env:USERPROFILE\.ssh\galeri_tarik"
   Get-Content "$env:USERPROFILE\.ssh\galeri_tarik.pub"
   ```

2. Di server, buat user `galeri-tarik` dan pasang kunci publik tadi:

   ```bash
   sudo adduser --disabled-password --gecos "" galeri-tarik
   sudo usermod -aG galeri-backup galeri-tarik
   sudo install -d -m 700 -o galeri-tarik -g galeri-tarik /home/galeri-tarik/.ssh
   echo "<isi galeri_tarik.pub>" | sudo tee /home/galeri-tarik/.ssh/authorized_keys
   sudo chown galeri-tarik:galeri-tarik /home/galeri-tarik/.ssh/authorized_keys
   sudo chmod 600 /home/galeri-tarik/.ssh/authorized_keys
   ```

3. Di laptop, terima sidik jari server sekali: `ssh -i "$env:USERPROFILE\.ssh\galeri_tarik" galeri-tarik@<ip-vps> exit` (jawab `yes`).
4. Simpan skrip ini sebagai `D:\Backup\tarik-backup-galeri.ps1` (ganti `D:\Backup` jika perlu). Skrip hanya menyalin file yang belum ada, lewat nama sementara supaya salinan setengah jadi tidak dianggap lengkap, lalu menghapus salinan laptop yang lebih tua dari 60 hari:

   ```powershell
   $server = "galeri-tarik@<ip-vps>"
   $kunci  = "$env:USERPROFILE\.ssh\galeri_tarik"
   $tujuan = "D:\Backup\galeri"
   New-Item -ItemType Directory -Force $tujuan | Out-Null

   $files = ssh -i $kunci $server "ls /var/backups/galeri"
   if ($LASTEXITCODE -ne 0) { exit 1 }
   foreach ($f in $files) {
     if (-not $f -or (Test-Path "$tujuan\$f")) { continue }
     scp -q -i $kunci "${server}:/var/backups/galeri/$f" "$tujuan\$f.part"
     if ($LASTEXITCODE -ne 0) { Remove-Item "$tujuan\$f.part" -ErrorAction SilentlyContinue; exit 1 }
     Move-Item "$tujuan\$f.part" "$tujuan\$f"
   }
   Get-ChildItem $tujuan -File | Where-Object LastWriteTime -lt (Get-Date).AddDays(-60) | Remove-Item
   ```

5. Jadwalkan setiap hari pukul 09.00 (jauh setelah backup 02.30 WIB). `StartWhenAvailable` menjalankan jadwal yang terlewat saat laptop menyala:

   ```powershell
   $aksi = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -ExecutionPolicy Bypass -File "D:\Backup\tarik-backup-galeri.ps1"'
   $jadwal = New-ScheduledTaskTrigger -Daily -At 9am
   Register-ScheduledTask -TaskName "Tarik backup Galeri" -Action $aksi -Trigger $jadwal -Settings (New-ScheduledTaskSettingsSet -StartWhenAvailable)
   Start-ScheduledTask -TaskName "Tarik backup Galeri"
   Get-ChildItem "D:\Backup\galeri"
   ```

   Jika Windows memblokir skrip, buat tugas yang sama lewat aplikasi Task Scheduler.

### B. Penyimpanan objek

Penyimpanan S3-compatible (mis. Backblaze B2 atau Cloudflare R2) lewat `rclone`, dijalankan setelah backup di server. Kelebihannya otomatis walau laptop mati; kekurangannya menambah satu layanan pihak ketiga berbayar (kecil per GB) yang harus disetujui pemilik. Belum ada langkah rinci; tulis di sini jika pilihan ini diambil.

## Memantau backup

Belum ada peringatan otomatis jika backup gagal, jadi cek setiap minggu (lihat [Pemeliharaan](pemeliharaan.md#mingguan)):

```bash
sudo ls -lht /var/backups/galeri | head -5        # file hari ini ada, ukurannya wajar (bukan 0)
sudo tail -n 3 /var/log/galeri-backup.log         # cron: "Backup <tanggal> selesai: …"
journalctl -u galeri-backup -n 5 --no-pager       # jika memakai timer
```

```powershell
Get-ChildItem "D:\Backup\galeri" | Sort-Object LastWriteTime -Descending | Select-Object -First 4
```

## Uji pulihkan berkala

Lakukan sekali setelah live, lalu setiap 3 bulan, dan setelah perubahan besar (upgrade PostgreSQL atau Prisma versi mayor). Uji dilakukan di laptop: kunci privat age memang ada di sana, salinan luar server ikut teruji, dan PostgreSQL 18 lokal sama versinya dengan server. Database uji bernama `galeri_pulih_uji` dan dihapus lagi di akhir; `galeri_dev` tidak disentuh.

1. Pastikan PostgreSQL lokal jalan (`pg_isready`; cara menyalakannya ada di [Setup lokal](../teknis/setup-lokal.md)).
2. Dekripsi backup yang mau diuji:

   ```powershell
   $tanggal = "2026-12-05"     # tanggal di nama file backup
   $kunci = "$env:USERPROFILE\galeri-backup-age.txt"
   $kerja = "$env:TEMP\uji-pulih-galeri"
   New-Item -ItemType Directory -Force $kerja | Out-Null
   age --decrypt -i $kunci -o "$kerja\db.dump" "D:\Backup\galeri\db-$tanggal.dump.age"
   age --decrypt -i $kunci -o "$kerja\uploads.tar.gz" "D:\Backup\galeri\uploads-$tanggal.tar.gz.age"
   ```

3. Pulihkan database ke database uji (password role `galeri` lokal diminta):

   ```powershell
   createdb -h localhost -U galeri galeri_pulih_uji
   pg_restore -h localhost -U galeri --no-owner -d galeri_pulih_uji "$kerja\db.dump"
   ```

4. Cek isi database:

   ```powershell
   @'
   SELECT count(*) AS migrasi_selesai FROM "_prisma_migrations" WHERE finished_at IS NOT NULL;
   SELECT
     (SELECT count(*) FROM "AdminUser")    AS akun_admin,
     (SELECT count(*) FROM "Artwork")      AS karya,
     (SELECT count(*) FROM "ArtworkImage") AS foto_karya,
     (SELECT count(*) FROM "Idea")         AS ide,
     (SELECT count(*) FROM "Content")      AS konten,
     (SELECT count(*) FROM "Post")         AS post,
     (SELECT count(*) FROM "Order")        AS pesanan;
   SELECT max("updatedAt") AS karya_terakhir_diubah FROM "Artwork";
   SELECT max("createdAt") AS pesanan_terakhir FROM "Order";
   '@ | Set-Content -Encoding ascii "$kerja\cek.sql"
   psql -h localhost -U galeri -d galeri_pulih_uji -f "$kerja\cek.sql"
   ```

5. Ekstrak foto dan cek setiap file yang dirujuk database ada:

   ```powershell
   New-Item -ItemType Directory -Force "$kerja\foto" | Out-Null
   tar -xzf "$kerja\uploads.tar.gz" -C "$kerja\foto"
   @'
   SELECT "storageKey" FROM "ArtworkImage"
   UNION SELECT "storageKey" FROM "ProjectPhoto" WHERE "storageKey" IS NOT NULL
   UNION SELECT "avatarKey" FROM "Setting" WHERE "avatarKey" IS NOT NULL
   UNION SELECT "imageKey" FROM "OrderItem" WHERE "imageKey" IS NOT NULL;
   '@ | Set-Content -Encoding ascii "$kerja\file.sql"
   $keys = psql -h localhost -U galeri -d galeri_pulih_uji -At -f "$kerja\file.sql"
   $hilang = @($keys | Where-Object { $_ -and -not (Test-Path "$kerja\foto\uploads\$_") })
   "File dirujuk: $(@($keys).Count), file di backup: $((Get-ChildItem "$kerja\foto\uploads" -File).Count), hilang: $($hilang.Count)"
   Invoke-Item (Get-ChildItem "$kerja\foto\uploads" -File | Select-Object -First 1).FullName
   ```

6. Uji **lolos** jika:
   - kedua file terdekripsi dan `pg_restore` selesai tanpa error;
   - `migrasi_selesai` sama dengan jumlah folder migrasi rilis yang berjalan (`ls /srv/galeri/app/prisma/migrations`, tanpa `migration_lock.toml`);
   - `akun_admin` = 1; jumlah karya dan pesanan masuk akal dibanding menu **Karya** dan **Pesanan** di Studio (boleh sedikit kurang: data setelah jam backup belum ada);
   - tanggal terakhir dekat dengan tanggal backup;
   - `hilang: 0`, dan foto yang dibuka tampil normal.
7. Hapus database dan file uji. Isinya data asli (data pembeli, hash password):

   ```powershell
   dropdb -h localhost -U galeri galeri_pulih_uji
   Remove-Item -Recurse -Force $kerja
   ```

8. Catat tanggal uji dan hasilnya (mis. di catatan pengelola password).

## Pulihkan sungguhan

Dipakai saat data di server rusak atau terhapus, saat VPS hilang, atau untuk rollback update yang migrasinya bermasalah ([Deploy](deploy.md#jika-update-gagal-rollback)).

### Siapkan file backup di server

- **Rollback update:** pakai `/var/backups/galeri-pra-update/db.dump` yang dibuat sebelum update. Tidak perlu dekripsi.
- **Backup harian:** dekripsi di laptop (langkah 2 [uji pulihkan](#uji-pulihkan-berkala)), lalu kirim ke folder pribadi di server:

  ```bash
  install -d -m 700 ~/pulih
  ```

  ```powershell
  scp "$kerja\db.dump" "$kerja\uploads.tar.gz" "<user-ssh>@<ip-vps>:pulih/"
  ```

Pakai backup database dan foto dari **tanggal yang sama**, supaya foto yang dirujuk database ada.

### Pulihkan database

```bash
sudo systemctl stop galeri

# Simpan keadaan sekarang dulu, untuk berjaga-jaga
sudo install -d -m 700 /var/backups/galeri-pra-update
sudo -u postgres pg_dump --format=custom --no-owner galeri_prod | sudo tee /var/backups/galeri-pra-update/sebelum-pulih.dump > /dev/null

# Ganti database dengan isi backup
sudo -u postgres dropdb --force galeri_prod
sudo -u postgres createdb --owner=galeri --encoding=UTF8 --template=template0 galeri_prod
sudo -u postgres pg_restore --no-owner --role=galeri -d galeri_prod < ~/pulih/db.dump
# rollback update: sudo cat /var/backups/galeri-pra-update/db.dump | sudo -u postgres pg_restore --no-owner --role=galeri -d galeri_prod

cd /srv/galeri/app
sudo -u galeri npx prisma migrate status
sudo -u galeri npx prisma migrate deploy     # hanya jika status menyebut migrasi yang belum diterapkan
sudo systemctl start galeri
curl -s http://127.0.0.1:3000/api/health
```

Peringatan "could not change directory" dari `sudo -u postgres` boleh diabaikan.

### Pulihkan foto

```bash
sudo systemctl stop galeri
sudo mv /srv/galeri/uploads "/srv/galeri/uploads-lama-$(date +%Y%m%d)"
sudo tar -C /srv/galeri -xzf ~/pulih/uploads.tar.gz
sudo chown -R galeri:galeri /srv/galeri/uploads
sudo chmod 750 /srv/galeri/uploads
sudo systemctl start galeri
```

Hapus `uploads-lama-…` setelah yakin hasilnya benar.

### Setelah memulihkan

1. Cek [kesehatan](deploy.md#12-cek-kesehatan), login Studio, dan beberapa karya serta fotonya di Galeri.
2. Halaman Galeri yang tersimpan di cache masih versi sebelum pemulihan. Simpan **Pengaturan** → **Profil publik** tanpa perubahan: itu me-revalidate seluruh Galeri.
3. **Jika toko aktif:** data antara jam backup dan saat pemulihan hilang, padahal pembayarannya mungkin tercatat di Midtrans.
   1. Matikan toko dulu (**Pengaturan** → **Toko**).
   2. Di dashboard Midtrans, lihat transaksi setelah jam backup. Untuk setiap transaksi lunas yang tidak ada di Studio → **Pesanan**: hubungi pembelinya, lalu ubah ketersediaan karya itu secara manual (mis. Terjual).
   3. Nyalakan toko lagi setelah semuanya cocok.
4. Hapus file sementara: `rm -rf ~/pulih`, dan `sudo rm /var/backups/galeri-pra-update/sebelum-pulih.dump` setelah yakin.

### Server hilang total

1. Siapkan VPS baru dengan [Deploy](deploy.md) langkah 1-6. Isi `.env` dari pengelola password (`SITE_URL` sama). Arahkan DNS ke IP baru.
2. Langkah 7 tanpa `prisma db seed`: setelah `npm ci`, [pulihkan database](#pulihkan-database) ke `galeri_prod` yang sudah dibuat di langkah 3 dan [pulihkan foto](#pulihkan-foto), lalu `prisma migrate deploy` dan `npm run build`.
3. Langkah 8-9 (systemd, Caddy). Lewati `admin:create`: akun admin ada di backup, dan aplikasi authenticator yang sama tetap berlaku.
4. Pasang lagi backup harian. Di laptop, hapus sidik jari server lama (`ssh-keygen -R <ip-vps-lama>`) dan perbarui IP di skrip tarik backup.

## Ekspor dari Studio (pelengkap)

Studio → **Pengaturan** → **Ekspor** mengunduh `ide.csv`, `konten.csv`, `post.csv`, `followers.csv`, `karya.csv`, dan `data.json` (semua tabel kecuali akun dan login). Berguna sebagai arsip yang bisa dibaca di Excel atau diolah program lain, misalnya diunduh sebulan sekali.

Ekspor **bukan pengganti** backup:

- foto tidak ikut, hanya nama filenya (`storageKey`);
- akun admin dan 2FA tidak ikut;
- Studio tidak punya fitur impor; pemulihan selalu dari backup server.

`data.json` memuat data pembeli dari tabel pesanan. Simpan di tempat yang aman, sama seperti backup.

## Terkait

- [Deploy ke VPS](deploy.md)
- [Checklist go-live](go-live.md)
- [Pemeliharaan](pemeliharaan.md)
- [Pemecahan masalah](pemecahan-masalah.md)
- [Model data](../teknis/data-model.md), [Pengaturan dan ekspor (panduan)](../panduan/13-pengaturan-ekspor.md)
- Keputusan backup: [Fase 2](../FASE-2.md#hasil-dan-keputusan-implementasi)
