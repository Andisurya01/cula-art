# Masuk dan berkeliling

Halaman ini menjelaskan cara masuk ke Studio, mengamankan akun dengan 2FA, mengenal menu di laptop dan HP, memasang Studio di HP, dan mencatat ide secepat mungkin dengan tombol **+ Ide**.

Studio ada di alamat `/studio` situsmu (mis. `namaanda.com/studio`). Halaman masuknya `/masuk`. Galeri publik tidak perlu login, jadi tautan ke Studio sengaja tidak dipasang di Galeri: simpan alamatnya sebagai bookmark.

## Langkah: masuk pertama kali

Akun pemilik dibuat sekali lewat perintah di server (lihat [Checklist go-live](../operasi/go-live.md)). Setelah itu:

1. Buka `/masuk`.
2. Isi **Email** dan **Password**, lalu tekan **Lanjut**.

![Halaman Masuk ke Studio: kolom Email dan Password dengan tombol Lanjut](../gambar/mulai/masuk.webp)

3. Karena ini login pertama, Studio meminta kamu mengaktifkan 2FA (verifikasi 2 langkah). Siapkan aplikasi authenticator di HP, mis. Google Authenticator atau Microsoft Authenticator.
4. Di aplikasi authenticator, pilih tambah akun lalu pindai QR yang tampil. Jika tidak bisa memindai, ketik **Kunci manual** di bawah QR.
5. Ketik 6 digit kode dari aplikasi di kolom **Kode dari aplikasi**, lalu tekan **Aktifkan**.

![Kartu Aktifkan 2FA: tiga langkah, QR dan kunci manual (disamarkan di gambar ini), kolom Kode dari aplikasi, dan tombol Aktifkan](../gambar/mulai/setup-2fa.webp)

Di gambar, QR dan kunci manual sengaja disamarkan. Di layarmu keduanya tampil jelas. Jangan pernah membagikan QR atau kuncinya ke siapa pun.

6. Studio menampilkan **Simpan kode pemulihan**: 10 kode sekali pakai. Tekan **Salin** atau **Unduh .txt**, lalu simpan di pengelola password atau cetak.
7. Centang **Saya sudah menyimpan kode ini di tempat aman.**, lalu tekan **Lanjut ke Studio**.

![Simpan kode pemulihan: daftar sepuluh kode (disamarkan di gambar ini), tombol Salin dan Unduh .txt, kotak centang, dan tombol Lanjut ke Studio](../gambar/mulai/kode-pemulihan.webp)

Kode pemulihan di gambar juga disamarkan. Kode ini hanya ditampilkan sekali.

## Langkah: masuk berikutnya

1. Buka `/masuk`, isi **Email** dan **Password**, tekan **Lanjut**.
2. Buka aplikasi authenticator di HP, ketik 6 digit kode untuk Studio Karya di kolom **Kode 2FA**.
3. Tekan **Masuk**.

![Verifikasi 2 langkah: kolom Kode 2FA, tombol Masuk, tautan Kembali dan Pakai kode pemulihan](../gambar/mulai/masuk-2fa.webp)

HP tidak ada di tangan? Tekan **Pakai kode pemulihan** dan ketik salah satu kode pemulihan. Setiap kode hanya bisa dipakai sekali. Jika HP hilang, buat ulang kode pemulihan setelah masuk (lihat [Pengaturan dan ekspor](13-pengaturan-ekspor.md)).

Sesi berlaku 30 hari sejak terakhir dipakai, jadi di perangkat yang sama kamu jarang perlu login ulang.

## Langkah: berkeliling di laptop

Setelah masuk, kamu tiba di **Beranda**. Di laptop, semua menu ada di menu samping kiri.

![Beranda Studio di laptop: menu samping dengan tombol + Ide, kartu Saatnya mencatat followers, Pesanan perlu diproses, dan Post minggu ini](../gambar/mulai/beranda.webp)

Urutan menu samping:

| Menu | Untuk apa | Panduan |
| --- | --- | --- |
| **Beranda** | Apa yang perlu dikerjakan hari ini | [Alur mingguan](01-alur-mingguan.md) |
| **Bank Ide** | Menampung dan menilai ide | [Bank Ide](02-bank-ide.md) |
| **Pipeline** | Papan produksi konten | [Pipeline](03-pipeline.md) |
| **Kalender** | Jadwal posting | [Kalender](04-kalender.md) |
| **Proyek & Seri** | Proses karya panjang dan konten berseri | [Proyek dan Seri](05-proyek-seri.md) |
| **Karya** | Karya yang tampil di Galeri | [Karya dan Galeri](06-karya-galeri.md) |
| **Pesanan** | Pesanan dari toko Galeri | [Toko dan Pesanan](12-toko-pesanan.md) |
| **Postingan** | Post yang sudah tayang dan metriknya | [Postingan dan metrik](07-postingan-metrik.md) |
| **Analitik** | Apa yang berhasil, per platform | [Analitik](08-analitik.md) |
| **Eksperimen** | Uji A/B sederhana | [Saran, Eksperimen, Review](09-saran-eksperimen-review.md) |
| **Review Mingguan** | Evaluasi dan rencana minggu depan | [Saran, Eksperimen, Review](09-saran-eksperimen-review.md) |
| **Pengaturan** | Pilar, jadwal, profil, toko, Panduan AI, akun, ekspor | [Pengaturan dan ekspor](13-pengaturan-ekspor.md) |
| **Tampilan** | Warna, font, dan animasi situs | [Tampilan](11-tampilan.md) |

Tombol **Mode gelap** (atau **Mode terang**) di bawah menu samping mengganti tampilan Studio di perangkat ini saja.

## Langkah: berkeliling di HP

Di HP, menu samping diganti menu bawah: **Beranda**, **Pipeline**, tombol **Ide** di tengah, **Kalender**, dan **Lainnya**.

![Beranda Studio di HP dengan menu bawah: Beranda, Pipeline, Ide, Kalender, Lainnya, dan tombol bulat + di kanan bawah](../gambar/mulai/beranda-hp.webp)

1. Tekan **Lainnya** untuk membuka semua menu lain.
2. Pilih menu yang kamu perlukan. Tombol **Mode gelap** juga ada di sini.
3. Tekan **×** untuk menutup.

![Menu lainnya di HP: kotak Bank Ide, Proyek & Seri, Karya, Pesanan, Postingan, Analitik, Eksperimen, Review Mingguan, Pengaturan, Tampilan, dan tombol Mode gelap](../gambar/mulai/menu-hp.webp)

## Langkah: memasang Studio di HP

Studio bisa dipasang di layar utama HP seperti aplikasi (PWA), jadi kamu tidak perlu mengetik alamat setiap kali.

1. Buka Studio di browser HP dan masuk seperti biasa.
2. Android (Chrome): buka menu titik tiga, pilih **Tambahkan ke layar utama** atau **Instal aplikasi**.
3. iPhone (Safari): tekan tombol bagikan, pilih **Tambahkan ke Layar Utama**.
4. Ikon **Studio** muncul di layar utama. Membukanya langsung ke Beranda Studio. Tekan lama ikonnya untuk pintasan ke **Bank Ide**.

Nama menu di browser bisa sedikit berbeda tergantung versi HP-mu.

Saat tidak ada internet, Studio menampilkan halaman **Studio sedang offline**. Halaman lain tidak bisa dibuka, tetapi kamu tetap bisa mencatat ide di sana dengan **Simpan ide di perangkat**. Ide itu masuk Bank Ide begitu Studio dibuka lagi dengan koneksi.

## Langkah: mencatat ide dengan + Ide

Tombol **+ Ide** ada di semua halaman Studio: di atas menu samping (laptop), dan tombol **Ide** di tengah menu bawah atau tombol bulat **+** di kanan bawah (HP). Di laptop, tekan tombol `N` di keyboard sebagai pintasan.

1. Tekan **+ Ide**.
2. Ketik **Judul**. Hanya judul yang wajib.
3. Jika sempat, pilih **Pilar** dan **Medium** (**Gambar**, **Clay**, atau **Campuran**).
4. Tekan **Simpan ide**. Ide masuk Bank Ide dengan status **Baru**.

![Dialog Ide baru di laptop: kolom Judul berisi Time-lapse sisik naga 60 detik, pilar Proses Clay dan medium Clay terpilih, tombol Simpan ide](../gambar/mulai/ide-cepat.webp)

![Dialog Ide baru di HP, dibuka dari tombol Ide di menu bawah](../gambar/mulai/ide-cepat-hp.webp)

## Tips

- Catat ide begitu muncul, walau hanya tiga kata. Pilar, medium, dan nilai potensi bisa dilengkapi nanti di [Bank Ide](02-bank-ide.md).
- Pasang Studio di HP supaya + Ide bisa dibuka dalam dua ketukan.
- Simpan file kode pemulihan di tempat yang berbeda dari HP authenticator-mu.

## Yang perlu diketahui

- 2FA wajib. Login tanpa kode 2FA tidak mungkin.
- Setelah 5 kali gagal login dalam 15 menit, login dikunci 15 menit. Pesan kesalahan sengaja tidak menyebut apakah email atau password yang salah.
- Kode pemulihan hanya tampil sekali. Jika lupa menyimpannya, buat ulang dari **Pengaturan** → **Akun & keamanan** → **Buat ulang kode**.
- Lupa password dan tidak bisa masuk sama sekali, atau HP authenticator dan kode pemulihan sama-sama hilang: reset hanya bisa lewat server. Lihat [Pemecahan masalah server](../operasi/pemecahan-masalah.md).
- Ide yang dicatat saat offline dikirim satu kali saja, jadi tidak tergandakan walau koneksi putus-sambung.
- Semua waktu di Studio ditampilkan dalam WIB.

## Terkait

- [Alur mingguan](01-alur-mingguan.md)
- [Bank Ide](02-bank-ide.md)
- [Pengaturan dan ekspor](13-pengaturan-ekspor.md): ganti password, sesi aktif, kode pemulihan
- [Tanya jawab](15-tanya-jawab.md)
