// DRAF kebijakan Pengembalian (Fase 8, S13), halaman /pengembalian.
//
// BUKAN NASIHAT HUKUM. Draf ini mengikuti alur toko yang dibangun: karya orisinal (stok 1), refund
// dilakukan pemilik di dashboard Midtrans lalu ditandai "Dana dikembalikan" di Studio, dan pembayaran yang
// masuk setelah pesanan kedaluwarsa/dibatalkan dikembalikan jika karyanya sudah tidak tersedia. WAJIB
// ditinjau pemilik sebelum toko dibuka untuk umum (go-live).
//
// Cara mengedit:
// - Ganti setiap penanda `[ISI: …]` dengan keputusan pemilik (penanda yang tersisa tampil disorot).
// - Kontak diambil otomatis dari Studio → Pengaturan → Profil publik (`ctx`).
// - Setelah mengubah isi, perbarui RETURNS_UPDATED_AT.

import { ORDER_CODE_PREFIX } from "@/features/shop/codes";
import { ORDER_STATUS_LABELS as STATUS } from "@/features/shop/status";
import { contactBlock, list, p, pageLink, sectionLink, steps } from "../blocks";
import type { LegalContext, LegalDocument } from "../types";

/** Tanggal terakhir isi halaman ini diubah (`yyyy-MM-dd`, WIB). */
export const RETURNS_UPDATED_AT = "2026-12-02";

export function returnsDocument(ctx: LegalContext): LegalDocument {
  return {
    key: "returns",
    title: "Pengembalian",
    headingSecond: "karya dan dana",
    summary: `Kapan karya yang dibeli di ${ctx.siteName} dapat dikembalikan, cara mengajukannya, dan bagaimana dana Anda dikembalikan.`,
    updatedAt: RETURNS_UPDATED_AT,
    sections: [
      {
        id: "ringkasan",
        title: "Ringkasnya",
        blocks: [
          list(
            "Setiap karya orisinal dan hanya ada satu, jadi kami tidak bisa menukarnya dengan karya yang sama. Jika pengembalian disetujui, dana Anda dikembalikan.",
            "Pengembalian diterima untuk karya yang rusak saat pengiriman atau tidak sesuai deskripsi.",
            "Pembayaran yang masuk setelah pesanan kedaluwarsa, padahal karyanya sudah dipesan orang lain, dikembalikan penuh.",
          ),
          p("Aturan pembelian lainnya ada di halaman ", pageLink("terms"), "."),
        ],
      },
      {
        id: "syarat",
        title: "Kapan pengembalian diterima",
        blocks: [
          list(
            "Karya rusak saat pengiriman. Rekam video tanpa putus sejak paket masih tertutup sampai karya terlihat, lalu foto kerusakan, kemasan, dan label pengiriman.",
            "Karya tidak sesuai deskripsi, misalnya karya yang diterima berbeda dari yang dipesan, atau ukuran dan bahannya berbeda jelas dari yang tertulis.",
          ),
          p("Laporkan dalam [ISI: batas waktu lapor, mis. 2 × 24 jam sejak paket diterima]. Laporan setelah batas waktu itu dapat ditolak."),
        ],
      },
      {
        id: "tidak-diterima",
        title: "Yang tidak termasuk",
        blocks: [
          list(
            "Berubah pikiran setelah membayar, termasuk sebelum karya dikirim, kecuali [ISI: pengecualian, jika ada, atau hapus kalimat ini].",
            "Perbedaan kecil warna atau tekstur karena cahaya foto, pengaturan layar, atau sifat karya buatan tangan.",
            "Kerusakan yang terjadi setelah karya diterima, misalnya saat dipindahkan, dibingkai, atau terkena air dan sinar matahari langsung.",
            ["Laporan kerusakan tanpa video atau foto bukti seperti dijelaskan di ", sectionLink("bagian sebelumnya", "syarat"), "."],
          ),
        ],
      },
      {
        id: "cara-mengajukan",
        title: "Cara mengajukan pengembalian",
        blocks: [
          steps(
            `Hubungi kami lewat kontak di bawah dalam batas waktu lapor. Sebutkan kode pesanan (diawali ${ORDER_CODE_PREFIX}-) dan jelaskan masalahnya.`,
            "Kirim video saat membuka paket dan foto bukti.",
            "Kami memeriksa laporan dan memberi jawaban dalam [ISI: lama pemeriksaan, mis. 2 hari kerja].",
            [
              "Jika disetujui, kirim karya kembali ke alamat yang kami berikan (lihat ",
              sectionLink("mengirim karya kembali", "kirim-kembali"),
              "). Untuk karya yang rusak parah, kami dapat memutuskan karya tidak perlu dikirim kembali.",
            ],
            "Setelah karya kami terima dan periksa, dana dikembalikan.",
          ),
        ],
      },
      {
        id: "kirim-kembali",
        title: "Mengirim karya kembali",
        blocks: [
          list(
            "Kemas karya dengan aman, sebaiknya memakai kemasan aslinya.",
            "Ongkos kirim pengembalian ditanggung [ISI: siapa yang menanggung ongkos kirim pengembalian, mis. penjual untuk karya rusak atau tidak sesuai].",
            "Pakai layanan kurir yang memberi nomor resi, lalu kirim nomor resinya kepada kami.",
          ),
        ],
      },
      {
        id: "pengembalian-dana",
        title: "Pengembalian dana",
        blocks: [
          list(
            "Dana dikembalikan lewat Midtrans ke metode pembayaran semula, jika metode itu mendukung pengembalian dana. Jika tidak, kami menghubungi Anda untuk cara lain, misalnya transfer ke rekening bank atas nama Anda.",
            "Jumlah yang dikembalikan: harga karya yang dikembalikan, [ISI: termasuk atau tidak termasuk ongkos kirim awal].",
            "Perkiraan waktu sampai dana diterima: [ISI: perkiraan hari kerja], tergantung metode pembayaran dan bank.",
            `Setelah dana dikembalikan, status pesanan Anda berubah menjadi "${STATUS.REFUNDED}".`,
          ),
        ],
      },
      {
        id: "pembayaran-terlambat",
        title: "Pembayaran setelah batas waktu",
        blocks: [
          list(
            `Jika pembayaran baru masuk setelah pesanan berstatus "${STATUS.EXPIRED}" dan karyanya masih tersedia, pesanan dilanjutkan seperti biasa.`,
            `Jika karyanya sudah dipesan atau dibeli orang lain, atau pesanan sudah berstatus "${STATUS.CANCELLED}", dana Anda dikembalikan penuh. Anda tidak perlu mengajukan permintaan; kami akan menghubungi Anda.`,
            ["Cara dan perkiraan waktunya sama dengan ", sectionLink("pengembalian dana", "pengembalian-dana"), " di atas."],
          ),
        ],
      },
      {
        id: "kontak",
        title: "Kontak",
        blocks: [p("Untuk mengajukan pengembalian atau bertanya tentang pengembalian dana, hubungi:"), contactBlock(ctx)],
      },
    ],
  };
}
