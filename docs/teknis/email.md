# Email

Email pesanan toko: jenisnya, kapan dikirim, cara pengirimannya lewat SMTP akun email pemilik, apa yang terjadi saat gagal, dan mode uji. Satu-satunya email yang dikirim aplikasi adalah email pesanan; login dan Studio tidak mengirim email.

## Modul

| File | Isi |
| --- | --- |
| `src/features/shop/email/mailer.ts` | `sendMail`, `mailStatus`, `ownerEmail`. Satu-satunya pembaca `SMTP_*` dan `MAIL_*`. |
| `src/features/shop/email/templates.ts` | `renderOrderEmail`: subjek, teks, dan HTML per jenis. |
| `src/features/shop/email/send.ts` | `sendOrderEmail(orderId, kind)`: susun, kirim, catat di linimasa. |
| `src/features/shop/events.ts` | `ORDER_EMAIL_KINDS` (label per jenis), `emailEventMessage`. |
| `src/features/orders/rules.ts` | `resendableEmailKinds`: jenis yang boleh dikirim ulang dari Studio. |

## Jenis email

| Jenis | Label di linimasa | Penerima | Dikirim saat |
| --- | --- | --- | --- |
| `created` | Pesanan dibuat | Pembeli | Pesanan dibuat (`createOrder`). Berisi item, total, batas bayar, dan tautan status. |
| `paid` | Pembayaran diterima | Pembeli | Pesanan menjadi Dibayar (`markOrderPaid`). Berisi item dan alamat pengiriman. |
| `owner_paid` | Pemberitahuan pesanan dibayar ke kamu | `OWNER_EMAIL` | Bersamaan dengan `paid`. Berisi nama pembeli, item, alamat, dan tautan ke pesanan di Studio. |
| `shipped` | Pesanan dikirim | Pembeli | Ditandai Dikirim (`advancePaidOrder`), dengan kurir dan nomor resi. |
| `cancelled` | Pesanan dibatalkan | Pembeli | Dibatalkan sebelum bayar (`cancelUnpaidOrder`), kecuali pembatalan karena pembayaran gagal dibuat. |
| `expired` | Pesanan kedaluwarsa | Pembeli | Lewat batas bayar (`markOrderExpired`). |

Selesai, Diproses, dan Dana dikembalikan tidak mengirim email.

- Tautan di email pembeli = halaman status `/pesanan/[token]`; di email pemilik = halaman pesanan di Studio. URL absolut dari `SITE_URL`.
- Email pembeli memuat kontak toko dari Profil publik (email, atau WhatsApp jika email kosong).
- Email `created` **tidak memuat teks bebas dari form** (nama, alamat, catatan), karena siapa pun bisa checkout dengan alamat email orang lain. Ini mencegah SMTP pemilik dipakai untuk mengirim pesan sembarang.
- Format: teks biasa + HTML sederhana. Isi di-escape (`escapeHtml`).

## Alur pengiriman

1. Transisi pesanan berhasil mengubah status (hanya sekali, karena transisi idempoten).
2. Email dijadwalkan **setelah respons** lewat `runAfterResponse` (`src/features/shop/revalidate.ts`, memakai `after()` Next). Pembeli tidak menunggu SMTP. Di luar request (mis. test), dijalankan langsung.
3. `sendOrderEmail` membaca pesanan, menyusun email, dan memanggil `sendMail`.
4. Hasilnya dicatat di linimasa pesanan: `EMAIL_SENT` atau `EMAIL_FAILED` dengan alasan singkat. Alamat dan isi email tidak ditulis ke log.

**Gagal kirim tidak membatalkan apa pun.** Pesanan, pembayaran, dan status tetap jalan. Pemilik bisa mengirim ulang dari detail pesanan di Studio (`resendOrderEmail`):

- Hanya jenis yang masih cocok dengan status: Menunggu pembayaran → `created`; Dibayar/Diproses → `paid` (+ `owner_paid`); Dikirim/Selesai → `shipped`; Dibatalkan → `cancelled`; Kedaluwarsa → `expired`.
- Tombol "Kirim ulang" di linimasa hanya muncul di percobaan gagal terakhir per jenis yang belum disusul "terkirim".

## SMTP

`sendMail` (`src/features/shop/email/mailer.ts`) memakai nodemailer:

- Butuh `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, dan `MAIL_FROM`. Jika salah satu kosong, pengiriman gagal dengan alasan "… belum diisi".
- Port `465` → TLS langsung. Port lain (mis. `587`) → STARTTLS wajib (`requireTLS`), tidak pernah teks polos.
- Timeout: koneksi 10 detik, salam 10 detik, socket 20 detik.
- `sendMail` **tidak pernah melempar**. Error diubah menjadi alasan singkat, mis. "server email menolak (EAUTH)" atau "server email tidak bisa dihubungi".
- `owner_paid` dikirim ke `OWNER_EMAIL`; jika kosong, tercatat gagal "OWNER_EMAIL belum diisi".
- Pengaturan → Toko menampilkan status email (`mailStatus`) tanpa menampilkan password.

Contoh Gmail: host `smtp.gmail.com`, port `465`, user = alamat Gmail, pass = app password (butuh verifikasi 2 langkah di akun Google). `MAIL_FROM` sebaiknya memakai alamat yang sama dengan `SMTP_USER`. Arti setiap variabel ada di [Variabel lingkungan](variabel-lingkungan.md#email); cara mengisinya di server ada di [Checklist go-live](../operasi/go-live.md).

## Mode uji

`MAIL_MOCK=1`:

- Email tidak dikirim. Setiap email ditulis ke `MAIL_OUTBOX_DIR` (default `./.mail-outbox`, relatif terhadap cwd) sebagai dua file: `<waktu>-<kode pesanan>-<jenis>.eml` (pesan MIME lengkap, persis seperti yang akan dikirim SMTP) dan `.html` (bisa dibuka di browser).
- Server mencetak log `[mail-mock] email ditulis ke folder uji: …`.
- Hasil tetap dicatat di linimasa sebagai terkirim.
- Pengirim default di mode uji jika `MAIL_FROM` kosong: `Galeri <noreply@localhost>`.
- Test selalu memakai mode ini (`MAIL_MOCK=1`, folder `.test-mail/<pid>`), lihat [Testing](testing.md#lingkungan-test).
- **Hanya situs lokal.** Mode uji aktif hanya jika `SITE_URL` kosong, localhost, atau `*.test`/`*.localhost` (`isLocalSiteUrl` di `src/lib/site.ts`). Di situs publik, `mailStatus()` menjadi "belum siap" dan `sendMail` gagal dengan alasan jelas (tercatat di linimasa pesanan, bisa dikirim ulang setelah `MAIL_MOCK` dihapus). Email tidak pernah diam-diam ditulis ke folder lokal.

Saat menguji dengan SMTP asli, jangan mengirim email ke alamat orang lain; pakai alamat sendiri.

## Menambah jenis email

1. Tambahkan jenis di `ORDER_EMAIL_KINDS` (`src/features/shop/events.ts`) beserta labelnya.
2. Tambahkan isi di `specFor` (`src/features/shop/email/templates.ts`). Jangan memuat teks bebas dari form jika email bisa dipicu publik.
3. Panggil lewat `afterChange` di `src/features/shop/transitions.ts` setelah transisi yang berhasil.
4. Jika boleh dikirim ulang, perbarui `resendEmailKind`/`resendableEmailKinds` di `src/features/orders/rules.ts`.
5. Test: email tertulis ke folder uji dan tercatat di linimasa.

## Terkait

- [Toko dan pembayaran](toko-pembayaran.md)
- [Variabel lingkungan](variabel-lingkungan.md)
- [Toko dan Pesanan](../panduan/12-toko-pesanan.md)
- [Checklist go-live](../operasi/go-live.md)
- [Pemecahan masalah](../operasi/pemecahan-masalah.md)
