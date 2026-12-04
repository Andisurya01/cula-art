// DRAF Kebijakan Privasi toko (Fase 8, S10 + S13), halaman /privasi.
//
// BUKAN NASIHAT HUKUM. Draf ini menjelaskan data yang benar-benar dikumpulkan dan dipakai oleh kode toko
// (checkout tamu, Midtrans, email SMTP, keranjang di localStorage) dan WAJIB ditinjau pemilik sebelum toko
// dibuka untuk umum (go-live). Satu-satunya rujukan hukum: UU No. 27 Tahun 2022 tentang Pelindungan Data
// Pribadi. Jangan menambah rujukan pasal/peraturan lain tanpa memeriksanya lebih dulu.
//
// Cara mengedit:
// - Ganti setiap penanda `[ISI: …]` dengan data sebenarnya (penanda yang tersisa tampil disorot).
// - Nama situs, kota, dan kontak diambil otomatis dari Studio → Pengaturan → Profil publik (`ctx`).
// - Jika cara toko memakai data berubah (mis. menambah analitik atau penyedia baru), perbarui halaman ini.
// - Setelah mengubah isi, perbarui PRIVACY_UPDATED_AT.

import { ORDER_CODE_PREFIX } from "@/features/shop/codes";
import { cityOrPlaceholder, contactBlock, list, p, pageLink, sectionLink, steps } from "../blocks";
import type { LegalContext, LegalDocument } from "../types";

/** Tanggal terakhir isi halaman ini diubah (`yyyy-MM-dd`, WIB). */
export const PRIVACY_UPDATED_AT = "2026-12-02";

export function privacyDocument(ctx: LegalContext): LegalDocument {
  return {
    key: "privacy",
    title: "Kebijakan Privasi",
    headingSecond: "untuk pembeli",
    summary: `Data apa yang dikumpulkan ${ctx.siteName} saat Anda membeli karya, untuk apa, siapa yang menerimanya, berapa lama disimpan, dan hak Anda atas data itu.`,
    updatedAt: PRIVACY_UPDATED_AT,
    sections: [
      {
        id: "ringkasan",
        title: "Ringkasnya",
        blocks: [
          list(
            "Kami hanya meminta data yang dibutuhkan untuk mengirim karya dan menghubungi Anda tentang pesanan.",
            "Pembayaran diproses Midtrans; situs ini tidak menyimpan data kartu atau rekening Anda.",
            "Halaman publik situs ini tidak memakai cookie, pelacak, atau analitik pihak ketiga.",
            "Kami tidak menjual data Anda dan tidak memakainya untuk iklan.",
          ),
        ],
      },
      {
        id: "pengelola",
        title: "Pengelola data",
        blocks: [
          p(
            `Data pribadi pembeli di ${ctx.siteName} dikelola oleh [ISI: nama lengkap pemilik atau nama usaha], dari ${cityOrPlaceholder(ctx)}. Halaman ini menjelaskan data yang kami kumpulkan, alasannya, dan hak Anda menurut Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).`,
          ),
          p("Aturan pembelian ada di halaman ", pageLink("terms"), "."),
        ],
      },
      {
        id: "data-checkout",
        title: "Data yang Anda isi saat checkout",
        blocks: [
          list(
            "Nama Anda, yang juga dipakai sebagai nama penerima paket.",
            "Alamat email, untuk email pesanan.",
            "Nomor WhatsApp.",
            "Alamat pengiriman: alamat lengkap, kecamatan, kota/kabupaten, provinsi, dan kode pos.",
            "Catatan untuk penjual (opsional).",
          ),
          p("Anda tidak perlu membuat akun untuk berbelanja. Data ini disimpan bersama pesanan Anda."),
        ],
      },
      {
        id: "data-lain",
        title: "Data lain yang tercatat",
        blocks: [
          list(
            "Rincian pesanan: kode pesanan, karya yang dibeli, harga, ongkos kirim, total, waktu, status, kurir, dan nomor resi.",
            "Informasi pembayaran dari Midtrans: status pembayaran, metode yang dipakai, nomor transaksi, dan waktunya. Kami hanya menyimpan informasi itu, tanpa nomor kartu atau rekening.",
            "Untuk mencegah penyalahgunaan, situs mencatat sidik acak (hash) alamat IP saat checkout supaya percobaan berulang bisa dibatasi. Alamat IP aslinya tidak disimpan, dan catatan ini dihapus secara berkala.",
            "Seperti situs web pada umumnya, server mencatat log teknis (alamat IP, waktu, halaman yang dibuka, dan jenis browser) untuk keamanan dan perbaikan masalah. Log ini dihapus bergilir secara otomatis.",
          ),
        ],
      },
      {
        id: "tujuan",
        title: "Untuk apa data dipakai",
        blocks: [
          list(
            "Memproses pesanan: memesan karya untuk Anda selama batas waktu bayar dan mencocokkan pembayaran dari Midtrans.",
            "Mengirim karya: nama, nomor WhatsApp, dan alamat dipakai untuk pengiriman.",
            "Menghubungi Anda tentang pesanan: email otomatis saat pesanan dibuat, dibayar, dikirim, dibatalkan, atau kedaluwarsa, serta WhatsApp atau email jika perlu konfirmasi.",
            "Menangani pengembalian karya dan pengembalian dana.",
            "Menyimpan catatan transaksi untuk pembukuan.",
            "Menjaga keamanan situs dan mencegah penyalahgunaan.",
          ),
          p("Kami tidak menjual data Anda, tidak memakainya untuk iklan, dan tidak mengirim pesan di luar urusan pesanan tanpa persetujuan Anda."),
        ],
      },
      {
        id: "penerima",
        title: "Pihak yang menerima data",
        blocks: [
          list(
            "Midtrans (penyedia layanan pembayaran): nama, email, nomor WhatsApp, kode pesanan, nama dan harga karya, serta total, untuk memproses pembayaran. Alamat pengiriman tidak dikirim ke Midtrans. Data yang Anda isi di halaman Midtrans diatur kebijakan privasi Midtrans.",
            "Penyedia email ([ISI: penyedia email yang dipakai untuk mengirim email pesanan, mis. Gmail]): alamat email, nama, dan isi email pesanan, yaitu rincian pesanan dan, pada email pembayaran dan pengiriman, alamat pengiriman.",
            "Kurir ([ISI: kurir yang dipakai]): nama, nomor WhatsApp, dan alamat pengiriman, untuk mengantar paket.",
            "Penyedia server ([ISI: penyedia server/hosting dan lokasi servernya]): tempat situs dan database disimpan.",
          ),
          p("Selain itu, data hanya kami berikan kepada pihak lain jika diwajibkan oleh hukum yang berlaku."),
          p(
            "Siapa pun yang memegang tautan halaman status pesanan dapat melihat ringkasan pesanan: nama, kota, provinsi, karya, total, kurir, dan nomor resi, tanpa alamat lengkap, email, atau nomor WhatsApp. Bagikan tautan itu hanya kepada orang yang Anda percaya.",
          ),
        ],
      },
      {
        id: "cookie",
        title: "Cookie dan penyimpanan di browser",
        blocks: [
          list(
            "Halaman publik situs ini tidak memasang cookie dan tidak memuat skrip iklan, pelacak, atau analitik pihak ketiga.",
            "Browser Anda menyimpan dua hal di penyimpanan lokal (localStorage) perangkat Anda: isi keranjang (daftar karya yang Anda pilih) dan pilihan tampilan terang/gelap. Isi keranjang dikirim ke situs hanya untuk memeriksa harga dan ketersediaan terbaru.",
            "Anda bisa menghapus data itu kapan saja lewat pengaturan browser.",
            "Halaman pembayaran berada di situs Midtrans dan mengikuti kebijakan Midtrans sendiri, termasuk soal cookie.",
          ),
        ],
      },
      {
        id: "lama-penyimpanan",
        title: "Berapa lama data disimpan",
        blocks: [
          list(
            "Pesanan yang dibayar beserta catatan transaksinya: [ISI: lama penyimpanan, mis. 5 tahun untuk catatan transaksi].",
            "Pesanan yang tidak dibayar (kedaluwarsa atau dibatalkan): [ISI: lama penyimpanan, mis. 1 tahun].",
            "Catatan pembatasan checkout (hash alamat IP): dihapus secara berkala.",
            "Log teknis server: dihapus bergilir secara otomatis.",
            "Salinan cadangan (backup) harian database: [ISI: berapa lama salinan cadangan disimpan].",
          ),
          p("Setelah masa itu lewat, data dihapus atau diubah sehingga tidak lagi bisa dikaitkan dengan Anda."),
        ],
      },
      {
        id: "hak-anda",
        title: "Hak Anda",
        blocks: [
          p("Sesuai UU PDP, Anda berhak:"),
          list(
            "mengakses data pribadi Anda yang kami simpan dan meminta salinannya;",
            "meminta perbaikan data yang salah atau tidak lengkap, misalnya alamat pengiriman sebelum karya dikirim;",
            "meminta penghapusan data Anda, selama data itu tidak wajib kami simpan (misalnya catatan transaksi selama masa penyimpanannya).",
          ),
          p("Anda juga dapat bertanya atau menyampaikan keberatan tentang cara kami memakai data Anda lewat ", sectionLink("kontak", "kontak"), " di bawah."),
        ],
      },
      {
        id: "cara-meminta",
        title: "Cara mengajukan permintaan",
        blocks: [
          steps(
            "Hubungi kami lewat kontak di bawah, sebaiknya dari email atau nomor WhatsApp yang Anda pakai saat checkout.",
            `Sebutkan kode pesanan (diawali ${ORDER_CODE_PREFIX}-) dan permintaan Anda.`,
            "Kami dapat meminta konfirmasi untuk memastikan permintaan itu memang dari Anda.",
            "Kami menanggapi dalam [ISI: jangka waktu tanggapan].",
          ),
        ],
      },
      {
        id: "keamanan",
        title: "Keamanan",
        blocks: [
          list(
            "Semua halaman situs memakai HTTPS (koneksi terenkripsi).",
            "Data pembeli hanya bisa dilihat pengelola toko setelah masuk dengan password dan verifikasi dua langkah (2FA).",
            "Kunci akses pembayaran hanya disimpan di server dan tidak pernah dikirim ke browser.",
            "Tautan halaman status pesanan memakai kode acak yang sulit ditebak.",
            "Database dicadangkan setiap hari supaya data tidak hilang.",
          ),
          p(
            "Tidak ada sistem yang sepenuhnya aman. Jika terjadi kebocoran data yang menyangkut Anda, kami akan memberi tahu Anda dan menjelaskan langkah yang kami ambil.",
          ),
        ],
      },
      {
        id: "perubahan",
        title: "Perubahan kebijakan",
        blocks: [
          p(
            "Kami dapat memperbarui kebijakan ini, misalnya jika cara toko berjalan berubah. Tanggal pembaruan terakhir tertera di bagian atas halaman.",
          ),
        ],
      },
      {
        id: "kontak",
        title: "Kontak",
        blocks: [p("Untuk pertanyaan atau permintaan tentang data pribadi Anda, hubungi:"), contactBlock(ctx)],
      },
    ],
  };
}
