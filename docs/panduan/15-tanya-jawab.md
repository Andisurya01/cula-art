# Tanya jawab

Jawaban singkat untuk pertanyaan yang sering muncul. Setiap jawaban menautkan halaman panduan yang lebih lengkap.

## Masuk dan keamanan

### Saya lupa password. Bagaimana?

Password tidak bisa direset dari halaman masuk. Pengelola server menjalankan perintah reset password; langkahnya ada di [Pemecahan masalah](../operasi/pemecahan-masalah.md).

### HP dengan aplikasi authenticator hilang.

Masuk memakai salah satu **kode pemulihan** (tekan **Pakai kode pemulihan** di langkah 2FA). Setelah masuk, buat ulang kode pemulihan di **Pengaturan** → **Akun & keamanan**. Jika kode pemulihan juga hilang, 2FA direset lewat server: lihat [Pemecahan masalah](../operasi/pemecahan-masalah.md).

### Kenapa saya tidak bisa masuk walau password benar?

Setelah 5 kali gagal dalam 15 menit, login dikunci 15 menit. Tunggu, lalu coba lagi. Lihat [Mulai di sini](00-mulai.md).

### Kenapa saya diminta masuk lagi?

Sesi berakhir jika tidak dipakai 30 hari, jika sesi dicabut di **Sesi aktif**, atau di perangkat lain setelah password diganti.

### Ada perangkat yang tidak saya kenal di Sesi aktif.

Tekan **Cabut** di perangkat itu, lalu ganti password. Lihat [Pengaturan dan ekspor](13-pengaturan-ekspor.md#langkah-amankan-akun).

## Konten dan metrik

### Kenapa konten tidak bisa pindah ke Siap Posting?

**Format** dan **Tipe hook** wajib diisi dulu di detail konten. Lihat [Pipeline](03-pipeline.md).

### Kenapa konten tidak bisa pindah ke Posted?

Butuh minimal satu versi platform dengan **Link post** dan **Waktu posting (WIB)**, dan waktunya tidak boleh di masa depan. Lihat [Pipeline](03-pipeline.md#langkah-tandai-konten-sudah-diposting).

### Saya lupa mengisi metrik H+1. Masih bisa?

Bisa, sampai hari ke-7. Setelah itu yang ditagih hanya H+7, karena keputusan memakai angka H+7. H+1 yang terlewat tetap bisa diisi lewat tab **H+1** di form metrik. Lihat [Postingan dan metrik](07-postingan-metrik.md).

### Kenapa skor relatif tertulis "—"?

Pembandingnya kurang dari 3 post sebelumnya di platform yang sama. Setelah ada 3 post bermetrik, angkanya muncul.

### Kenapa TikTok dan Instagram tidak pernah dijumlahkan?

Views TikTok dan reach Instagram dihitung dengan cara berbeda, jadi menjumlahkannya menghasilkan angka yang menyesatkan. Setiap angka, grafik, saran, dan eksperimen selalu per platform. Lihat [Analitik](08-analitik.md).

### Kenapa saran tidak muncul?

Saran berbasis performa butuh minimal 3 post per kelompok yang dibandingkan, dengan metrik terisi. Saran yang disembunyikan juga tidak tampil selama 7 hari. Lihat [Saran, Eksperimen, Review](09-saran-eksperimen-review.md).

### Saya salah mengetik angka metrik.

Buka detail post, lalu tekan **Ubah** di kartu snapshot. Angka dan skor langsung dihitung ulang.

## Asisten AI

### Tombol AI bilang "Asisten AI nonaktif".

Nyalakan **AI aktif** di **Pengaturan** → **Panduan AI**. Jika kunci API belum terpasang, pengelola server perlu memasangnya. Lihat [Asisten AI](10-asisten-ai.md).

### Apakah AI bisa memposting atau menyimpan sendiri?

Tidak. AI hanya mengisi draf di form. Kamu yang menekan simpan.

### AI menolak karena batas tercapai.

Batas harian atau bulanan sudah habis. Tunggu besok/bulan depan, atau naikkan batasnya di **Pengaturan** → **Panduan AI**.

## Karya dan Galeri

### Karya sudah dibuat tapi tidak muncul di Galeri.

Karya harus **Terbit**. Periksa panel **Publikasi** di detail karya: syarat yang belum terpenuhi ditandai merah. Lihat [Karya dan Galeri](06-karya-galeri.md#langkah-terbitkan-karya-ke-galeri).

### Foto tidak muncul di Galeri.

Periksa:

- karya sudah **Terbit** (Draft tidak pernah tampil);
- foto diunggah sebagai foto karya jadi, bukan hanya foto proses;
- setiap foto punya teks alternatif (syarat terbit);
- coba muat ulang halaman Galeri. Jika masih tidak tampil, lihat [Pemecahan masalah](../operasi/pemecahan-masalah.md).

### Kenapa harga tidak tampil di Galeri?

**Tampilkan harga di Galeri** dimatikan. Galeri menulis "Harga atas permintaan" dan karya tidak bisa dibeli online.

### Kenapa tombol Beli tidak muncul?

Tombol Beli butuh toko aktif, karya **Terbit** dan **Tersedia**, harga ditampilkan, dan harga lebih dari 0.

## Toko dan pesanan

### Toko tidak bisa dinyalakan.

Halaman hukum masih punya isian `[ISI: …]`. Jumlahnya tampil di kartu **Halaman hukum** di **Pengaturan** → **Toko**.

- Kota dan kontak kamu isi sendiri: **Kota** dan **WhatsApp** atau **Email kontak** di **Pengaturan** → **Profil publik**, lalu **Simpan profil**.
- Isian lain tidak bisa diisi dari Studio. Pengelola mengisinya di kode lalu merilis versi baru (lihat [Go-live](../operasi/go-live.md#8-halaman-hukum)).

Lihat [Toko dan Pesanan](12-toko-pesanan.md#langkah-siapkan-toko).

### Pesanan kedaluwarsa. Apa yang terjadi?

Pembeli tidak membayar sampai batas waktu. Pesanan ditutup otomatis, karya kembali **Tersedia**, dan pembeli menerima email "Pesanan kedaluwarsa". Pembeli bisa memesan ulang dari katalog.

### Pembeli membayar setelah pesanan kedaluwarsa.

Jika semua karyanya masih **Tersedia**, pembayaran diterima dan pesanan menjadi **Dibayar** seperti biasa. Jika karya sudah dibeli orang lain, pesanan ditandai **Perlu refund**: kembalikan dananya lewat dashboard Midtrans, lalu tekan **Tandai dana sudah dikembalikan**. Lihat [Toko dan Pesanan](12-toko-pesanan.md#langkah-tangani-refund).

### Pembeli bilang sudah bayar, tapi status masih Menunggu pembayaran.

Buka detail pesanan dan tekan **Cek status pembayaran**. Pembeli juga bisa menekan **Cek status** di halaman status pesanannya.

### Pembeli dari provinsi tertentu tidak bisa checkout.

Provinsi itu belum masuk zona ongkir aktif. Tambahkan di **Pengaturan** → **Toko** → **Zona ongkir**. Lihat [Toko dan Pesanan](12-toko-pesanan.md#langkah-atur-zona-ongkir).

### Pembeli ingin membatalkan setelah membayar.

**Batalkan** hanya untuk pesanan yang belum dibayar. Untuk yang sudah dibayar, lakukan refund di dashboard Midtrans, lalu tekan **Tandai dikembalikan dananya** dan **Tandai dikembalikan**. Lihat [Toko dan Pesanan](12-toko-pesanan.md#langkah-tangani-refund).

### Pembeli tidak menerima email.

Minta pembeli memeriksa folder spam. Dari detail pesanan, tekan **Kirim ulang email**. Linimasa pesanan mencatat setiap email yang terkirim atau gagal.

## Data

### Bagaimana mencadangkan data?

Unduh **Semua data (JSON)** di **Pengaturan** → **Ekspor** untuk cadangan pribadi. Cadangan lengkap (termasuk foto) dilakukan di server: lihat [Backup dan pulihkan](../operasi/backup-pulihkan.md).

### Bisakah saya memakai Studio tanpa internet?

Studio bisa dipasang sebagai aplikasi di HP. Saat offline, Studio menampilkan halaman "Studio sedang offline" dan kamu tetap bisa menyimpan ide di perangkat; ide itu masuk Bank Ide begitu Studio dibuka lagi dengan koneksi. Menu lain butuh internet. Lihat [Mulai di sini](00-mulai.md).

## Terkait

- [Mulai di sini](00-mulai.md)
- [Alur mingguan](01-alur-mingguan.md)
- [Pemecahan masalah (operasi)](../operasi/pemecahan-masalah.md)
