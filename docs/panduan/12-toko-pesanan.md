# Toko dan Pesanan

Galeri bisa menjual karya orisinal. Pembeli memilih karya, mengisi alamat, dan membayar lewat Midtrans tanpa perlu membuat akun. Kamu menyiapkan toko di **Pengaturan** → **Toko**, lalu memproses pesanan di menu **Pesanan** sampai karya dikirim.

Satu karya = satu barang. Begitu dibayar, karya otomatis berstatus **Terjual** dan tidak bisa dibeli orang lain.

## Status pesanan

| Status | Artinya | Yang kamu lakukan |
| --- | --- | --- |
| **Menunggu pembayaran** | Pesanan dibuat, belum dibayar. Karya berstatus **Dipesan** | Tunggu. Bisa **Batalkan** jika diminta pembeli |
| **Dibayar** | Pembayaran diterima Midtrans. Karya **Terjual** | **Proses** atau langsung **Kirim** |
| **Diproses** | Karya sedang dikemas | **Kirim** |
| **Dikirim** | Kurir dan nomor resi sudah diisi | **Selesai** setelah paket diterima |
| **Selesai** | Paket sudah diterima pembeli | Tidak ada |
| **Kedaluwarsa** | Batas waktu bayar lewat. Karya kembali **Tersedia** | Tidak ada |
| **Dibatalkan** | Dibatalkan sebelum dibayar. Karya kembali **Tersedia** | Tidak ada |
| **Dana dikembalikan** | Uang sudah dikembalikan ke pembeli (final) | Tidak ada |

Penanda **Perlu refund** muncul jika pembayaran masuk setelah pesanan **Kedaluwarsa** atau **Dibatalkan** dan karyanya sudah tidak tersedia. Lihat [Langkah: tangani refund](#langkah-tangani-refund).

## Langkah: siapkan toko

Tab **Toko** berisi empat kartu, dari atas ke bawah: **Toko**, **Halaman hukum**, **Zona ongkir**, dan **Status konfigurasi**. Kartu **Toko** ada paling atas, tetapi dinyalakan paling akhir, setelah kartu lain siap.

1. Buka **Pengaturan** → tab **Toko**.
2. Lihat kartu **Halaman hukum** (kartu kedua). Halaman yang belum lengkap menampilkan "N isian belum diisi". Tekan **Pratinjau** untuk membaca draf dengan isian yang disorot, atau **Halaman publik** untuk melihat yang tampil ke pembeli.
3. Isi bagian yang bisa kamu lengkapi sendiri: buka tab **Profil publik**, isi **Kota** dan minimal satu kontak (**WhatsApp** atau **Email kontak**), lalu tekan **Simpan profil**. Halaman hukum mengambil kota dan kontak dari sini.
4. Penanda `[ISI: …]` lain (mis. nama pemilik atau usaha, kurir, lama pengemasan, penyedia server, lama penyimpanan data) tidak bisa diisi dari Studio. Kirim keputusanmu ke pengelola. Pengelola mengisinya di kode lalu merilis versi baru (lihat [Go-live](../operasi/go-live.md#8-halaman-hukum)).
5. Atur **Zona ongkir** (lihat langkah berikut).
6. Periksa kartu **Status konfigurasi** (paling bawah): **Pembayaran**, **Email**, dan **Email pemilik** harus "siap"/"terisi". Ketiganya diatur pengelola lewat konfigurasi server, bukan dari Studio. Jika ada yang "belum siap", minta pengelola menyelesaikannya (lihat [Go-live](../operasi/go-live.md#4-midtrans-sandbox) langkah 4 dan 5).
7. Kembali ke kartu **Toko** di paling atas. Isi **Batas waktu bayar (menit)**, nyalakan **Toko aktif**, lalu tekan **Simpan**. Badge di kanan atas kartu berubah menjadi **Aktif**.

![Pengaturan → Toko: kartu Toko dengan Toko aktif dan Batas waktu bayar, peringatan Halaman hukum belum lengkap dan Pembayaran mode uji, Halaman hukum dengan jumlah isian belum diisi, Zona ongkir, dan Status konfigurasi](../gambar/toko/pengaturan.webp)

Di gambar ini toko sudah **Aktif** walau halaman hukum belum lengkap, karena data contoh menyalakannya langsung. Di Studio-mu, sakelar **Toko aktif** terkunci selama masih ada isian, dengan keterangan "Belum bisa dinyalakan: halaman hukum masih berisi penanda [ISI: …]".

Detail teknis ada di [Toko dan pembayaran (teknis)](../teknis/toko-pembayaran.md).

## Langkah: atur zona ongkir

Ongkir tetap per pesanan (bukan per karya), menurut provinsi tujuan.

1. Di kartu **Zona ongkir**, tekan **Zona**.
2. Isi **Nama zona**, mis. "Pulau Jawa". Nama ini tampil di checkout.
3. Isi **Tarif per pesanan** dalam Rupiah, mis. 25.000. Isi 0 untuk gratis ongkir.
4. Biarkan **Zona aktif** menyala.
5. Centang provinsinya. Pakai **Cari provinsi**, **Pilih yang belum punya zona**, atau **Kosongkan**.
6. Tekan **Simpan**.

![Dialog Zona ongkir baru: Nama zona, Tarif per pesanan, Zona aktif, dan daftar provinsi dengan Cari provinsi, Pilih yang belum punya zona, dan Kosongkan](../gambar/toko/zona.webp)

Tombol panah mengubah urutan zona di checkout. Menu **…** berisi **Ubah**, **Nonaktifkan**/**Aktifkan**, dan **Hapus**. Peringatan "N provinsi belum masuk zona aktif" menyebut provinsi yang belum bisa checkout; pembeli dari sana diminta menghubungimu.

## Langkah: proses pesanan sampai dikirim

1. Saat pesanan dibayar, kamu menerima email pemberitahuan, Beranda menampilkan kartu **Pesanan perlu diproses**, dan menu **Pesanan** menampilkan penanda "N perlu diproses".
2. Buka **Pesanan** di menu samping (di HP: **Lainnya** → **Pesanan**). Tekan filter **Perlu diproses**.
3. Tekan pesanan untuk membuka detailnya. Periksa **Karya**, **Pembeli**, alamat kirim, dan **Pembayaran**.
4. Tekan **Proses** saat mulai mengemas. Status menjadi **Diproses**.
5. Tekan **Salin alamat** untuk menyalin alamat ke aplikasi kurir.
6. Setelah paket diserahkan ke kurir, tekan **Kirim**.
7. Isi **Kurir** dan **Nomor resi**, lalu tekan **Tandai dikirim**. Pembeli menerima email "Pesanan dikirim" berisi keduanya.
8. Setelah paket diterima, tekan **Selesai**.

![Daftar Pesanan: penanda 3 perlu diproses, peringatan 1 pesanan perlu dikembalikan dananya, filter status, pencarian kode atau nama pembeli, rentang tanggal, dan daftar pesanan dengan total dan status](../gambar/pesanan/daftar.webp)

![Detail pesanan uji berstatus Dibayar: Karya dengan subtotal, ongkir, dan total; Pembeli dan alamat kirim dengan Salin alamat; Pembayaran; Linimasa; dan tombol Proses, Kirim, Kirim ulang email, Tandai dikembalikan dananya](../gambar/pesanan/detail.webp)

![Dialog Kirim pesanan: kolom Kurir dan Nomor resi, tombol Tandai dikirim](../gambar/pesanan/kirim.webp)

Tulis catatan internal di **Tambah catatan** (mis. "Dibungkus kayu, dikirim Senin"). Catatan hanya terlihat di Studio dan masuk **Linimasa**.

## Langkah: tangani refund

Studio tidak mengembalikan uang sendiri. Refund selalu dilakukan di dashboard Midtrans, lalu dicatat di Studio.

Studio juga tidak menghitung jumlah refund. Berapa yang dikembalikan, termasuk ongkir atau tidak, kamu tentukan sendiri saat refund di dashboard Midtrans. Samakan dengan isi halaman **Pengembalian** tokomu.

Pembeli minta batal setelah membayar:

1. Lakukan refund di dashboard Midtrans dan kabari pembeli.
2. Di detail pesanan, tekan **Tandai dikembalikan dananya**. Tombol ini ada untuk pesanan **Dibayar**, **Diproses**, **Dikirim**, dan **Selesai**.
3. Isi **Catatan (opsional)**, mis. jumlah yang dikembalikan, lalu tekan **Tandai dikembalikan**.
4. Status menjadi **Dana dikembalikan** dan tidak bisa diubah lagi.
5. Karya tetap **Terjual**. Pesanan **Dana dikembalikan** tidak lagi mengunci karya, jadi kamu bisa mengubah **Ketersediaan** sendiri di menu **Karya**, mis. kembali ke **Tersedia** jika karya dijual lagi.

Pembayaran masuk setelah pesanan kedaluwarsa atau dibatalkan:

1. Daftar Pesanan menampilkan peringatan "N pesanan perlu dikembalikan dananya". Tekan **Lihat pesanannya** atau filter **Perlu refund**.
2. Detail pesanan menampilkan kotak **Dana perlu dikembalikan**.
3. Kembalikan dananya lewat dashboard Midtrans dan kabari pembeli.
4. Tekan **Tandai dana sudah dikembalikan**, isi **Catatan (opsional)**, lalu tekan **Tandai dikembalikan**. Penanda **Perlu refund** hilang.

Di mode uji (komputer pengembang) tidak ada dashboard Midtrans dan tidak ada uang yang berpindah. Langsung tekan tombol tandainya saja.

![Detail pesanan Kedaluwarsa dengan penanda Perlu refund: kotak Dana perlu dikembalikan dan tombol Tandai dana sudah dikembalikan](../gambar/pesanan/perlu-refund.webp)

## Langkah: tangani pesanan yang belum dibayar

1. Buka pesanan berstatus **Menunggu pembayaran**.
2. Tekan **Cek status pembayaran** jika pembeli bilang sudah bayar tapi status belum berubah.
3. Jika pembeli batal, tekan **Batalkan**, lalu **Batalkan pesanan**. Karya kembali **Tersedia**.

Pesanan yang tidak dibayar sampai batas waktu otomatis menjadi **Kedaluwarsa** saat Galeri atau Studio dibuka berikutnya.

## Langkah: uji pesanan sendiri

Coba alur lengkap sebelum go-live, tanpa uang sungguhan. Ada dua cara bayar uji:

- **Mode uji** di komputer pengembang: halaman Midtrans diganti "Halaman bayar tiruan". Email tidak dikirim, tetapi ditulis ke folder `.mail-outbox/`.
- **Midtrans Sandbox** di server: halaman Midtrans sungguhan, tetapi uangnya simulasi. Ikuti [Go-live](../operasi/go-live.md#12-nyalakan-toko-dan-uji-sandbox) langkah 12.

1. Siapkan karya uji: judul mis. "Uji toko", **Tersedia**, harga kecil, **Tampilkan harga di Galeri** menyala, lalu **Terbitkan**. Pastikan **Toko aktif** menyala.
2. Buka karya itu di Galeri, lalu tekan **Beli**.
3. Isi checkout dengan nama, email, dan WhatsApp milikmu sendiri. Centang persetujuan, lalu tekan **Lanjut ke pembayaran**.
4. Di mode uji, tekan **Bayar (berhasil)** di halaman bayar tiruan. Di Sandbox, selesaikan pembayaran dengan simulator Midtrans Sandbox.
5. Browser kembali ke halaman status pesanan dengan status **Dibayar**.
6. Di Studio, buka **Pesanan** → filter **Perlu diproses** → pesanan uji. Tekan **Proses**, lalu **Kirim**. Isi **Kurir** dan **Nomor resi** contoh, lalu tekan **Tandai dikirim**.
7. Tutup pesanan uji: tekan **Tandai dikembalikan dananya**, isi catatan "Pesanan uji", lalu tekan **Tandai dikembalikan**. Di Sandbox, refund dulu di dashboard Midtrans Sandbox. Di mode uji, langsung tandai.
8. Status menjadi **Dana dikembalikan**. Karya uji tetap **Terjual**, dan karya terjual tidak bisa dihapus: buka karya uji di menu **Karya**, lalu tekan **Arsipkan**.

![Halaman bayar tiruan (mode uji): kode pesanan, total, batas bayar, dan tombol Bayar (berhasil), Gagal (ditolak), Batal, Kedaluwarsa](../gambar/galeri/bayar-uji.webp)

**Batalkan** tidak bisa dipakai untuk menutup pesanan uji yang sudah dibayar. Cara menutup yang sama dipakai di [Go-live](../operasi/go-live.md#12-nyalakan-toko-dan-uji-sandbox).

## Tips

- Cek **Perlu diproses** setiap hari selama toko aktif.
- Pakai pencarian **Kode atau nama pembeli** dan **Dari (WIB)**/**Sampai (WIB)** untuk menemukan pesanan lama, lalu tekan **Cari**.
- Pembeli tidak menerima email? Tekan **Kirim ulang email** di detail pesanan.
- Sebelum go-live, uji alur lengkap dengan mode uji atau Sandbox (lihat [Langkah: uji pesanan sendiri](#langkah-uji-pesanan-sendiri)).

## Yang perlu diketahui

- Harga dan ongkir selalu dihitung ulang server dari data karya dan zona. Harga yang diubah setelah pesanan dibuat tidak mengubah pesanan itu.
- **Toko aktif** tidak bisa dinyalakan selama halaman hukum masih punya isian `[ISI: …]`. Toko yang sudah aktif tetap berjalan; mematikan toko selalu bisa.
- Selama toko aktif, **Profil publik** menolak perubahan yang mengosongkan kota atau semua kontak, karena halaman hukum memakainya. Isi lagi, atau matikan toko dulu.
- Saat toko nonaktif, tombol beli hilang dan checkout ditolak. Pengunjung tetap bisa **Tanya karya ini**.
- **Batas waktu bayar** 15-1.440 menit (bawaan 60). Selama itu karya berstatus **Dipesan**. Perubahan berlaku untuk pesanan baru.
- Pembayaran yang terlambat masuk tetap diterima jika semua karyanya masih **Tersedia**: pesanan berubah menjadi **Dibayar**. Jika ada yang sudah tidak tersedia, pesanan ditandai **Perlu refund**.
- **Batalkan** hanya untuk pesanan yang belum dibayar. Pesanan yang sudah dibayar diselesaikan dengan refund.
- Data pembeli (email, WhatsApp, alamat) hanya terlihat di Studio. Halaman status pesanan untuk pembeli hanya menampilkan nama, kota, dan provinsi.
- Screenshot di halaman ini memakai mode uji: data pembeli fiktif dan penyedia "Mode uji (tanpa uang sungguhan)".

## Terkait

- [Galeri dan pembeli](14-galeri-dan-pembeli.md): alur dari sisi pembeli
- [Karya dan Galeri](06-karya-galeri.md)
- [Pengaturan dan ekspor](13-pengaturan-ekspor.md): profil publik
- [Toko dan pembayaran (teknis)](../teknis/toko-pembayaran.md)
- [Tanya jawab](15-tanya-jawab.md)
