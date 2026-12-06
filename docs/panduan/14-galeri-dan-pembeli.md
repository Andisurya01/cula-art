# Galeri dan pembeli

Galeri adalah situs publik tempat pengunjung melihat karya, membaca cerita di baliknya, menghubungimu, dan membeli karya yang tersedia. Halaman ini menjelaskan Galeri dari sisi pengunjung dan pembeli, supaya kamu tahu apa yang mereka lihat dan bisa membantu jika ada pertanyaan.

Isi Galeri diatur dari Studio: karya di [Karya dan Galeri](06-karya-galeri.md), profil di [Pengaturan dan ekspor](13-pengaturan-ekspor.md#langkah-isi-profil-publik-galeri), toko di [Toko dan Pesanan](12-toko-pesanan.md), dan rupa situs di [Tampilan](11-tampilan.md).

## Beranda

Beranda menampilkan nama situs, tagline, bio singkat, dan karya **Unggulan**. Header berisi menu **Beranda**, **Karya**, **Tentang**, tombol mode terang/gelap, dan ikon keranjang (saat toko aktif).

![Beranda Galeri: header dengan menu Beranda, Karya, Tentang, hero dengan nama situs, dan karya unggulan](../gambar/galeri/beranda.webp)

Di HP, menu ada di balik ikon garis tiga di kanan atas.

![Beranda Galeri di layar HP](../gambar/galeri/beranda-hp.webp)

Footer berisi tombol **Kirim pesan**, tautan kontak dan media sosial, serta tautan **Syarat & Ketentuan**, **Kebijakan Privasi**, dan **Pengembalian** saat toko aktif.

## Langkah: cari karya di katalog

1. Tekan **Karya** di header.
2. Ketik di **Cari judul…** untuk mencari judul.
3. Saring medium (**Semua**, **Gambar**, **Patung clay**, **Campuran**), status (**Semua status**, **Tersedia**, **Terjual/koleksi**), dan tahun (**Semua tahun**).
4. Pilih **Urutkan**: **Terbaru**, **Unggulan**, **Termurah**, atau **Termahal**.
5. Tekan **Muat lagi** di bawah untuk melihat karya berikutnya.

![Katalog karya: kolom Cari judul, filter medium, ketersediaan, tahun, urutan, dan kartu karya dengan foto, judul, dan harga](../gambar/galeri/katalog.webp)

## Langkah: lihat detail karya

1. Tekan kartu karya.
2. Geser foto dengan tombol panah atau tekan gambar kecil di bawahnya.
3. Baca harga, medium, tahun, ukuran, dan ketersediaan, lalu gulir untuk membaca cerita dan foto proses.
4. Pilih tindakan:
   - **Beli**: langsung ke checkout dengan karya ini;
   - **Tambah ke keranjang**: simpan dulu, lanjut melihat karya lain;
   - **Tanya karya ini**: membuka WhatsApp (atau email) dengan pesan otomatis berisi judul dan tautan karya;
   - **Bagikan**: menyalin tautan karya.

![Detail karya Kepala Naga Merah: foto besar, harga Rp 1.850.000, tombol Beli, Tambah ke keranjang, Tanya karya ini, Bagikan, dan penanda Tersedia](../gambar/galeri/detail-karya.webp)

Tombol **Beli** dan **Tambah ke keranjang** hanya muncul jika toko aktif, karya **Terbit** dan **Tersedia**, harganya ditampilkan, dan harganya lebih dari 0. Selain itu pengunjung hanya melihat **Tanya karya ini**.

## Halaman Tentang

Halaman **Tentang** menampilkan foto profil, cerita, kota, dan kontak dari **Pengaturan** → **Profil publik**.

![Halaman Tentang: foto profil, cerita pembuat karya, dan kontak](../gambar/galeri/tentang.webp)

## Langkah: beli karya (sisi pembeli)

1. Tekan ikon keranjang di header (atau **Lihat keranjang** setelah menambah karya).
2. Periksa isi keranjang. Tekan **Hapus** untuk mengeluarkan karya. Karya yang sudah tidak tersedia ditandai "Tidak ikut checkout".
3. Tekan **Lanjut ke checkout**.

![Keranjang: satu karya dengan harga, tombol Hapus, Ringkasan, dan tombol Lanjut ke checkout](../gambar/galeri/keranjang.webp)

4. Isi **Kontak**: **Nama lengkap**, **Email**, dan **Nomor WhatsApp**.
5. Isi **Alamat pengiriman**: **Alamat lengkap**, **Provinsi** (ongkir langsung tampil), **Kota/kabupaten**, **Kecamatan**, **Kode pos**, dan **Catatan (opsional)**.
6. Periksa **Ringkasan pesanan**: subtotal, ongkir, dan total.
7. Centang persetujuan **Syarat & Ketentuan**, **Kebijakan Privasi**, dan **Kebijakan Pengembalian**.
8. Tekan **Lanjut ke pembayaran**.

![Checkout: Kontak, Alamat pengiriman dengan ongkir per provinsi, Ringkasan pesanan dengan total, centang persetujuan, dan tombol Lanjut ke pembayaran](../gambar/galeri/checkout.webp)

![Checkout di layar HP](../gambar/galeri/checkout-hp.webp)

9. Pembeli dibawa ke halaman pembayaran Midtrans, lalu memilih cara bayar (mis. transfer virtual account, QRIS, e-wallet, atau kartu) dan menyelesaikan pembayaran sebelum batas waktu.
10. Setelah membayar, Midtrans mengarahkan pembeli kembali ke halaman status pesanan.

Screenshot berikut memakai **mode uji**: halaman Midtrans diganti "Halaman bayar tiruan" dengan tombol **Bayar (berhasil)**, **Gagal (ditolak)**, **Batal**, dan **Kedaluwarsa**. Halaman ini hanya ada di komputer pengembang dan tidak pernah muncul di situs sungguhan; pembeli sungguhan selalu melihat halaman Midtrans.

![Halaman bayar tiruan (mode uji): kode pesanan, total, batas bayar, dan tombol Bayar (berhasil), Gagal (ditolak), Batal, Kedaluwarsa](../gambar/galeri/bayar-uji.webp)

## Langkah: cek status pesanan (sisi pembeli)

1. Buka tautan halaman status dari email konfirmasi, atau dari halaman yang terbuka setelah membayar.
2. Lihat judul status (mis. "Pembayaran diterima, terima kasih!"), **Kode pesanan**, dan **Perjalanan pesanan**: **Pesanan dibuat**, **Dibayar**, **Diproses**, **Dikirim**, **Selesai**.
3. Saat **Menunggu pembayaran**, tekan **Bayar sekarang** untuk melanjutkan pembayaran, atau **Cek status** jika sudah membayar tapi status belum berubah.
4. Setelah dikirim, **Kurir** dan **Nomor resi** tampil di halaman ini (dengan **Salin resi**).
5. Tekan **Salin tautan halaman** untuk menyimpan tautannya.

![Halaman status pesanan berstatus Dibayar: judul Pembayaran diterima, kode pesanan, Perjalanan pesanan, Rincian biaya, dan Dikirim ke](../gambar/galeri/status-pesanan.webp)

## Email yang diterima pembeli

| Kapan | Email |
| --- | --- |
| Pesanan dibuat | Konfirmasi pesanan + tautan halaman status dan batas bayar |
| Pembayaran diterima | Pembayaran diterima |
| Kamu menekan **Tandai dikirim** | Pesanan dikirim, berisi kurir dan nomor resi |
| Kamu membatalkan pesanan yang belum dibayar | Pesanan dibatalkan |
| Batas bayar lewat | Pesanan kedaluwarsa |

Kamu sendiri menerima email saat pesanan dibayar.

## Tips

- Bagikan tautan detail karya (tombol **Bagikan**) di bio dan caption, bukan hanya tautan Beranda.
- Pembeli yang ragu biasanya menekan **Tanya karya ini**. Pastikan WhatsApp di Profil publik aktif.
- Minta pembeli menyebut **Kode pesanan** saat menghubungimu, supaya mudah dicari di menu Pesanan.

## Yang perlu diketahui

- Pembeli tidak perlu akun. Halaman status hanya bisa dibuka lewat tautannya dan hanya menampilkan nama, kota, dan provinsi penerima.
- Keranjang disimpan di browser pembeli (maks. 10 karya). Harga dan ketersediaan diperiksa ulang server saat checkout.
- Selama menunggu pembayaran, karya berstatus **Dipesan** dan tidak bisa dibeli orang lain. Jika tidak dibayar sampai batas waktu, pesanan **Kedaluwarsa** dan karya kembali **Tersedia**.
- Pembayaran yang masuk setelah pesanan kedaluwarsa hanya diterima jika karya masih tersedia. Jika tidak, dana dikembalikan (lihat [Toko dan Pesanan](12-toko-pesanan.md#langkah-tangani-refund)).
- Satu email maksimal punya 2 pesanan yang menunggu pembayaran. Checkout dari satu jaringan juga dibatasi untuk mencegah penyalahgunaan.
- Provinsi yang belum masuk zona ongkir aktif tidak bisa checkout; pembeli diminta menghubungimu.
- Selama halaman hukum belum lengkap, pengunjung tidak melihat isinya. Judulnya tampil sebagai "… sedang disiapkan" (mis. "Syarat & Ketentuan sedang disiapkan") dengan kalimat "Halaman ini sedang disiapkan dan belum bisa dibaca.", serta tombol **Hubungi kami** dan **Lihat karya**. Di Studio, peringatan untuk keadaan yang sama menyebutnya "belum tersedia".

## Terkait

- [Toko dan Pesanan](12-toko-pesanan.md)
- [Karya dan Galeri](06-karya-galeri.md)
- [Tampilan](11-tampilan.md)
- [Tanya jawab](15-tanya-jawab.md)
