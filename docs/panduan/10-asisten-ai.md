# Asisten AI

Asisten AI membantu menulis draf: ide, hook, script, caption, hashtag, teks karya, ringkasan review, dan penjelasan performa post. Hasilnya selalu berupa pilihan yang kamu pakai atau abaikan. AI tidak pernah menyimpan, menerbitkan, atau memposting apa pun sendiri.

## Di mana tombol AI berada

| Tombol | Tempat | Hasilnya |
| --- | --- | --- |
| **Kembangkan ide** | Form lengkap ide di [Bank Ide](02-bank-ide.md) | Angle, hook, dan format yang disarankan |
| **Ide dari proyek** | Bank Ide dan detail proyek ([Proyek dan Seri](05-proyek-seri.md)) | 3-5 ide konten berseri dari proyek |
| **Bantu AI** di **Teks hook** | Detail konten ([Pipeline](03-pipeline.md)) | Beberapa opsi hook |
| **Bantu AI** di **Script / storyboard** | Detail konten | Draf script dan shot list |
| **Bantu AI** di **Caption** | Versi platform di detail konten | Caption dan hashtag untuk platform itu |
| **Dari foto** | Detail karya ([Karya dan Galeri](06-karya-galeri.md)) | Ringkasan, cerita, dan teks alternatif foto |
| **Draf ringkasan** | [Review Mingguan](09-saran-eksperimen-review.md#langkah-isi-review-mingguan) | Draf refleksi dari angka minggu itu |
| **Kenapa?** | Detail post ([Postingan](07-postingan-metrik.md)) | Penjelasan kenapa post di atas atau di bawah biasanya |

## Langkah: pakai Bantu AI

1. Tekan tombol AI di samping kolom, mis. **Bantu AI** di **Teks hook**.
2. Panel **Bantu AI** terbuka di samping. Jika perlu, tulis instruksi tambahan (mis. "lebih santai"), lalu tekan **Buat**. Opsi muncul satu per satu.
3. Baca opsinya. Tekan **Pakai** pada opsi yang cocok: isinya masuk ke kolom form.
4. Belum cocok? Ubah instruksi tambahan (mis. "lebih singkat, sebut warna birunya"), lalu tekan **Buat ulang**.
5. Sunting hasilnya seperlunya, lalu tekan tombol simpan form seperti biasa, mis. **Simpan perubahan**.

![Panel Bantu AI: Hook dengan penanda Mode uji, 5 opsi teks hook masing-masing dengan tombol Pakai, kolom instruksi tambahan, tombol Buat ulang, dan keterangan Mode uji: tanpa biaya](../gambar/ai/panel.webp)

Bagian bawah panel menunjukkan perkiraan biaya per permintaan, mis. "Perkiraan ±US$0,02 per permintaan". Screenshot di atas dibuat dalam **Mode uji**: AI dijalankan tanpa API sungguhan (untuk pengembangan), hasilnya contoh tetap, dan bawahnya bertuliskan "Mode uji: tanpa biaya". Di situs sungguhan penanda ini tidak muncul.

## Langkah: isi Panduan AI

Panduan AI adalah "buku gaya" yang dibaca AI di setiap permintaan, supaya hasilnya terdengar seperti kamu.

1. Buka **Pengaturan** → tab **Panduan AI**.
2. Di **Gaya bahasa**, pilih **Nada bahasa**, **Campuran bahasa Inggris**, **Emoji**, **Panjang caption**, isi **Sapaan**, **CTA favorit**, dan **Catatan gaya**.
3. Di **Contoh terbaik**, tekan **Tambah contoh** dan tempel hook atau caption terbaikmu (maks. 10).
4. Isi **Fakta kreator dan karya**: hal yang benar tentang kamu dan karyamu (bahan, teknik, kota). AI tidak boleh mengarang fakta di luar ini.
5. Isi **Hashtag** untuk **Umum** dan per pilar, terpisah untuk TikTok dan Instagram.
6. Isi **Kata atau topik yang dihindari**.
7. Tekan **Simpan panduan**.

![Pengaturan → Panduan AI: Pengaturan teknis (status kunci API, AI aktif, model, batas biaya per bulan, batas panggilan per hari), Pemakaian bulan ini, dan Isi Panduan AI](../gambar/ai/panduan.webp)

## Langkah: atur batas biaya

1. Di tab **Panduan AI**, bagian **Pengaturan teknis**, periksa **Kunci API** (terpasang atau belum).
2. Nyalakan atau matikan **AI aktif**.
3. Pilih **Model default**.
4. Isi **Batas biaya per bulan** (US$0,50-500) dan **Batas panggilan per hari** (1-1000).
5. Tekan **Simpan pengaturan**.
6. Pantau **Pemakaian bulan ini**: jumlah panggilan, token, biaya, dan berapa draf yang benar-benar dipakai.

## Tips

- Isi Panduan AI dulu sebelum memakai tombol AI. Contoh terbaik paling berpengaruh pada gaya hasil.
- Pakai instruksi tambahan yang spesifik ("maks. 8 kata", "mulai dengan pertanyaan") daripada menekan **Buat ulang** berkali-kali.
- Angka **Draf dipakai** menunjukkan seberapa berguna AI. Jika jarang dipakai, perbaiki Panduan AI.

## Yang perlu diketahui

- Kunci API dipasang di server oleh pengelola (lihat [Asisten AI (teknis)](../teknis/asisten-ai.md)), tidak pernah diketik di Studio.
- Jika AI dimatikan, tombol AI menampilkan "Asisten AI nonaktif. Nyalakan di Pengaturan → Panduan AI."
- Batas harian dan bulanan dicek sebelum AI dipanggil. Jika batas tercapai, permintaan ditolak tanpa biaya, dan pesannya menyebut batas mana yang tercapai.
- Angka seperti ER, skor, dan median selalu dihitung Studio, lalu dikirim ke AI. AI hanya menjelaskan, tidak menghitung.
- **Kenapa?** dan **Draf ringkasan** hanya memakai kelompok dengan minimal 3 post; kelompok lebih kecil diberi label "data belum cukup".
- **Dari foto** mengirim foto karya ke AI. Teks alternatif dan cerita tetap perlu kamu periksa sebelum menerbitkan.
- Hasil AI masuk ke form sebagai draf. Tanpa menekan tombol simpan, tidak ada yang berubah. Pengecualian yang tetap butuh tindakanmu: opsi **Ide dari proyek** punya tombol **Simpan sebagai ide** yang langsung menyimpannya ke Bank Ide, dan penjelasan **Kenapa?** hanya bisa dibaca atau disalin (**Salin**).

## Terkait

- [Pengaturan dan ekspor](13-pengaturan-ekspor.md)
- [Bank Ide](02-bank-ide.md)
- [Pipeline](03-pipeline.md)
- [Karya dan Galeri](06-karya-galeri.md)
- [Saran, Eksperimen, Review](09-saran-eksperimen-review.md)
