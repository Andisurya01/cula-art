# Alur mingguan

Halaman ini merangkai semua menu Studio menjadi satu kebiasaan mingguan: ide dicatat, diproduksi, diposting, diukur dua kali (H+1 dan H+7), lalu Review Mingguan menentukan fokus minggu berikutnya. Di sini juga ada alur menerbitkan karya ke Galeri dan memproses pesanan.

Titik awal setiap hari adalah **Beranda**: Studio sudah menyusun apa yang perlu dikerjakan.

![Beranda Studio utuh: pengingat followers, Pesanan perlu diproses, Post minggu ini, Streak, Tugas hari ini, Saran, Metrik tertunda, grafik followers, ringkasan Pipeline, dan Konten macet](../gambar/mulai/beranda-penuh.webp)

## Membaca Beranda

Dari atas ke bawah (kartu hanya muncul jika ada isinya):

| Kartu | Artinya | Yang kamu lakukan |
| --- | --- | --- |
| **Saatnya mencatat followers** | Satu platform belum punya snapshot followers dalam 7 hari terakhir | Tekan **Isi snapshot followers** |
| **Saatnya review mingguan** | Muncul mulai Minggu pukul 18.00 WIB sampai review minggu itu disimpan. Senin-Selasa berubah menjadi **Review minggu lalu belum diisi** | Tekan tautannya untuk membuka **Review Mingguan** |
| **Pesanan perlu diproses** | Pesanan yang sudah dibayar tapi belum dikirim, plus jumlah yang menunggu pembayaran dan yang perlu dikembalikan dananya | Tekan **Buka** atau salah satu pesanan |
| **Post minggu ini** | Konten yang sudah tayang dibanding target mingguan, plus yang terjadwal | Pastikan target tercapai |
| **Streak** | Berapa minggu berturut-turut post tayang memenuhi target | Jaga supaya tidak putus |
| **Tugas hari ini** | Post terjadwal hari ini, post yang **Lewat jadwal** (maks. 7 hari ke belakang), dan konten terjadwal dua hari lagi yang **Belum siap** | Kerjakan dari atas |
| **Saran** | Tiga saran terpenting dari data post dan pipeline; **Lihat semua** membuka sisanya | Ikuti tautan tindakannya, atau **Sembunyikan 7 hari** |
| **Metrik tertunda** | Post yang sudah waktunya diisi metrik H+1 atau H+7 | Tekan **Isi H+1** atau **Isi H+7** |
| **Followers TikTok** / **Followers Instagram** | Grafik mini followers 30 hari terakhir, satu per platform | Cukup dilihat |
| **Pipeline** | Jumlah konten per tahap | Cukup dilihat; buka menu **Pipeline** untuk detailnya |
| **Konten macet** | Konten yang lebih dari 7 hari di tahap yang sama | Lanjutkan ke tahap berikutnya, atau hapus kontennya jika batal |

Tanggal di bawah judul Beranda ("Minggu 30 November 2026") adalah awal minggu berjalan. Minggu di Studio selalu Senin sampai Minggu WIB.

## Siklus satu minggu

Ritme bawaan (bisa diubah di [Pengaturan](13-pengaturan-ekspor.md)):

| Waktu | Kegiatan | Menu |
| --- | --- | --- |
| Kapan saja | Catat ide dengan **+ Ide** | [Masuk dan berkeliling](00-mulai.md) |
| Sabtu dan Minggu | Rekam gambar dan clay (batch) | [Pipeline](03-pipeline.md) |
| Senin dan Rabu malam | Editing | [Pipeline](03-pipeline.md) |
| Selasa, Kamis, Sabtu 19.00 WIB | Slot posting | [Kalender](04-kalender.md) |
| 24 jam dan 7 hari setelah posting | Isi metrik H+1 dan H+7 | [Postingan dan metrik](07-postingan-metrik.md) |
| Minggu malam | Review Mingguan dan rencana minggu depan | [Saran, Eksperimen, Review](09-saran-eksperimen-review.md) |

```mermaid
flowchart LR
  A[Catat ide] --> B[Jadikan Konten]
  B --> C[Produksi dan Editing]
  C --> D[Siap Posting]
  D --> E[Jadwalkan di Kalender]
  E --> F[Posting lalu tandai Posted]
  F -->|24 jam| G[Isi metrik H+1]
  G -->|7 hari| H[Isi metrik H+7]
  H --> I[Review Mingguan]
  I -->|fokus minggu depan| A
```

## Alur: dari ide sampai posting sampai metrik

1. **Catat ide** dengan **+ Ide** dari halaman mana pun. Ide masuk [Bank Ide](02-bank-ide.md) berstatus **Baru**.
2. **Nilai ide** di Bank Ide: isi **Potensi** dan **Effort**, lalu urutkan dengan **Skor gabungan**.
3. **Jadikan Konten**: ide terpilih masuk Pipeline di kolom **Perencanaan**. Lihat [Bank Ide: jadikan ide konten](02-bank-ide.md#langkah-jadikan-ide-konten).
4. **Rencanakan** di detail konten: format, tipe hook, teks hook, script, shot list. **Bantu AI** bisa membuatkan draf (lihat [Asisten AI](10-asisten-ai.md)).
5. **Produksi dan edit**: pindahkan kartu ke **Produksi**, lalu **Editing**, sambil mencentang checklist. Lihat [Pipeline: pindahkan konten ke tahap berikutnya](03-pipeline.md#langkah-pindahkan-konten-ke-tahap-berikutnya).
6. **Siap Posting**: tulis caption dan hashtag di versi TikTok dan Instagram. Format dan tipe hook wajib sudah terisi.
7. **Jadwalkan** di Kalender: seret kartu ke slot kosong atau tekan **Jadwalkan**. Lihat [Kalender](04-kalender.md#langkah-jadwalkan-konten).
8. **Posting** di TikTok/Instagram (Studio tidak memposting otomatis), lalu pindahkan konten ke **Posted** dan tempel link post serta waktu posting. Lihat [Pipeline: tandai konten sudah diposting](03-pipeline.md#langkah-tandai-konten-sudah-diposting).
9. **Isi metrik H+1** sehari kemudian dan **H+7** seminggu kemudian. Beranda dan Postingan mengingatkan. Lihat [Postingan dan metrik](07-postingan-metrik.md#langkah-isi-metrik-h1-atau-h7).
10. **Baca hasilnya** di detail post dan [Analitik](08-analitik.md).

## Alur: menerbitkan karya ke Galeri

1. Proyek selesai? Buka detail proyek di **Proyek & Seri**, tekan **Jadikan Karya**. Karya Draft dibuat dengan judul, medium, dan tahun dari proyek (lihat [Proyek dan Seri](05-proyek-seri.md)). Karya juga bisa dibuat kosong dari menu **Karya** → **Karya baru**.
2. Di detail karya, unggah foto karya jadi, pilih cover, dan isi teks alternatif setiap foto.
3. Isi ringkasan, cerita, ukuran, bahan, ketersediaan, dan harga. Pilih video proses dari konten Posted.
4. Tekan **Terbitkan** setelah semua syarat terbit tercentang. Lihat [Karya dan Galeri: terbitkan karya ke Galeri](06-karya-galeri.md#langkah-terbitkan-karya-ke-galeri).
5. Bagikan tautan karya di bio atau caption.

## Alur: memproses pesanan sampai dikirim

1. Pembeli membayar di Galeri. Beranda menampilkan kartu **Pesanan perlu diproses** dan kamu menerima email pemberitahuan.
2. Buka pesanan di menu **Pesanan**, tekan **Proses** saat mulai mengemas.
3. Setelah diserahkan ke kurir, tekan **Kirim**, isi kurir dan nomor resi, lalu **Tandai dikirim**. Pembeli menerima email berisi resi.
4. Setelah karya sampai, tekan **Selesai**.
5. Ada peringatan **Dana perlu dikembalikan**? Kembalikan dana lewat dashboard Midtrans, lalu tandai di Studio.

Rinciannya di [Toko dan Pesanan: proses pesanan sampai dikirim](12-toko-pesanan.md#langkah-proses-pesanan-sampai-dikirim) dan [tangani refund](12-toko-pesanan.md#langkah-tangani-refund).

## Alur: Review Mingguan

1. Minggu malam, buka **Review Mingguan** dari pengingat di Beranda.
2. Baca **Ringkasan otomatis**: konten tayang dibanding target, followers bertambah, post terbaik dan terburuk per platform, dan saran aktif.
3. Isi snapshot followers per platform jika belum.
4. Jawab tiga pertanyaan **Refleksi** (boleh dibantu **Draf ringkasan** AI).
5. Tulis **Fokus minggu depan**, pilih 2-3 konten, dan jadwalkan ke slot minggu depan.
6. Tekan **Simpan review**.

Rinciannya di [Saran, Eksperimen, Review: isi Review Mingguan](09-saran-eksperimen-review.md#langkah-isi-review-mingguan).

## Tips

- Mulai hari dari Beranda dan kerjakan **Tugas hari ini** dari atas.
- Isi metrik lewat HP saat istirahat: form singkat, kurang dari satu menit.
- Jangan sembunyikan saran **Metrik tertunda** terlalu sering: keputusan dan saran memakai angka H+7.

## Yang perlu diketahui

- "Post per minggu" dihitung per konten. Satu konten yang tayang di TikTok dan Instagram dihitung satu post.
- Streak dihitung per minggu WIB dengan target saat ini. Minggu berjalan menambah streak jika target sudah tercapai, dan tidak memutusnya jika belum.
- Kartu **Pesanan perlu diproses** muncul saat toko aktif atau ada pesanan.
- Semua angka dibandingkan dalam satu platform saja. TikTok dan Instagram tidak pernah dijumlahkan.

## Terkait

- [Masuk dan berkeliling](00-mulai.md)
- [Pipeline](03-pipeline.md)
- [Postingan dan metrik](07-postingan-metrik.md)
- [Saran, Eksperimen, Review](09-saran-eksperimen-review.md)
- [Toko dan Pesanan](12-toko-pesanan.md)
