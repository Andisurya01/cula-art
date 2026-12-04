// DRAF Syarat & Ketentuan toko (Fase 8, S13), halaman /syarat-ketentuan.
//
// BUKAN NASIHAT HUKUM. Draf ini disusun dari alur toko yang benar-benar dibangun (keranjang, checkout
// tanpa akun, Midtrans, ongkir per zona, batas waktu bayar) dan WAJIB ditinjau pemilik sebelum toko
// dibuka untuk umum (go-live). Sebaiknya minta orang yang paham hukum ikut membaca.
//
// Cara mengedit:
// - Ganti setiap penanda `[ISI: …]` dengan data sebenarnya. Penanda yang tersisa tampil disorot di
//   halaman dan dihitung test/pemeriksaan (`countPlaceholders`).
// - Nama situs, kota, dan kontak diambil otomatis dari Studio → Pengaturan → Profil publik (`ctx`).
// - Setelah mengubah isi, perbarui TERMS_UPDATED_AT.
// - Jangan menjanjikan fitur yang tidak ada (akun pembeli, kupon, cicilan khusus); dicek test.

import { galleryCopy } from "@/features/gallery/copy";
import { ORDER_CODE_PREFIX } from "@/features/shop/codes";
import { MAX_ITEMS_PER_ORDER } from "@/features/shop/pricing";
import { ORDER_STATUS_LABELS as STATUS } from "@/features/shop/status";
import { cityOrPlaceholder, contactBlock, list, p, pageLink, sectionLink, steps } from "../blocks";
import type { LegalContext, LegalDocument } from "../types";

/** Tanggal terakhir isi halaman ini diubah (`yyyy-MM-dd`, WIB). */
export const TERMS_UPDATED_AT = "2026-12-02";

export function termsDocument(ctx: LegalContext): LegalDocument {
  return {
    key: "terms",
    title: "Syarat & Ketentuan",
    headingSecond: "belanja karya",
    summary: `Aturan membeli karya orisinal di ${ctx.siteName}: cara memesan, harga dan ongkos kirim, batas waktu bayar, pengiriman, pembatalan, dan hak cipta.`,
    updatedAt: TERMS_UPDATED_AT,
    sections: [
      {
        id: "tentang-ketentuan",
        title: "Tentang ketentuan ini",
        blocks: [
          p(
            `Ketentuan ini berlaku untuk setiap pembelian karya lewat situs ${ctx.siteName}. Dengan mencentang persetujuan Syarat & Ketentuan saat checkout, Anda menyetujui ketentuan ini.`,
          ),
          p(
            "Baca juga ",
            pageLink("privacy"),
            " (data apa yang kami simpan dan untuk apa) dan kebijakan ",
            pageLink("returns"),
            " (kapan karya dapat dikembalikan dan dana dikembalikan).",
          ),
        ],
      },
      {
        id: "penjual",
        title: "Penjual",
        blocks: [
          p(
            `Karya di situs ini dibuat dan dijual langsung oleh senimannya, [ISI: nama lengkap pemilik atau nama usaha], dari ${cityOrPlaceholder(ctx)}. Di halaman ini penjual disebut "kami" dan pembeli disebut "Anda".`,
          ),
          p("Pertanyaan tentang karya atau pesanan dapat dikirim lewat ", sectionLink("kontak", "kontak"), " di bagian akhir halaman ini."),
        ],
      },
      {
        id: "karya",
        title: "Karya yang dijual",
        blocks: [
          list(
            "Setiap karya adalah karya orisinal buatan tangan dan hanya ada satu. Setelah terjual, karya yang sama tidak bisa dipesan lagi.",
            "Saat ini toko hanya menjual karya orisinal, bukan cetakan atau reproduksi.",
            "Kami memotret dan menjelaskan setiap karya seakurat mungkin. Warna di layar bisa sedikit berbeda dari aslinya karena cahaya, kamera, dan pengaturan layar. Ukuran diukur manual, jadi bisa berbeda sedikit.",
            `Hanya karya dengan tombol "${galleryCopy.shop.buy}" yang bisa dibeli lewat situs. Untuk karya lain, gunakan tombol "${galleryCopy.inquiry.button}".`,
          ),
        ],
      },
      {
        id: "cara-memesan",
        title: "Cara memesan",
        blocks: [
          steps(
            `Tambahkan karya ke keranjang (maksimal ${MAX_ITEMS_PER_ORDER} karya per pesanan). Keranjang disimpan di browser Anda dan belum memesan karya: selama Anda belum checkout, karya masih bisa dibeli orang lain.`,
            "Checkout tanpa perlu membuat akun: isi nama, email, nomor WhatsApp, dan alamat pengiriman lengkap, lalu setujui Syarat & Ketentuan.",
            "Periksa ringkasan pesanan. Harga, ketersediaan, ongkos kirim, dan total selalu dihitung ulang oleh situs saat pesanan dibuat.",
            "Setelah pesanan dibuat, karya dipesan atas nama Anda dan Anda diarahkan ke halaman pembayaran Midtrans.",
            "Bayar sebelum batas waktu. Tautan halaman status pesanan dikirim ke email Anda; simpan tautan itu untuk memantau pesanan.",
          ),
        ],
      },
      {
        id: "harga-ongkir",
        title: "Harga dan ongkos kirim",
        blocks: [
          list(
            "Semua harga dalam Rupiah. Harga yang berlaku adalah harga saat pesanan dibuat; perubahan harga setelahnya tidak memengaruhi pesanan Anda.",
            "Ongkos kirim adalah tarif tetap per pesanan sesuai zona provinsi tujuan, berapa pun jumlah karyanya. Ongkos kirim dihitung saat checkout setelah Anda memilih provinsi.",
            "Saat ini pengiriman hanya ke alamat di Indonesia. Jika provinsi Anda belum masuk zona pengiriman, checkout tidak bisa dilanjutkan; hubungi kami untuk menanyakan pengiriman.",
            "Total yang dibayar adalah harga karya ditambah ongkos kirim. Kami tidak menambahkan biaya lain di luar total yang tertera.",
          ),
        ],
      },
      {
        id: "batas-waktu",
        title: "Batas waktu pembayaran",
        blocks: [
          p(
            `Setiap pesanan punya batas waktu pembayaran yang tertera di email pesanan, halaman pembayaran, dan halaman status pesanan. Selama batas waktu itu, karya berstatus "${galleryCopy.availability.RESERVED}" dan tidak bisa dibeli orang lain.`,
          ),
          p(
            `Jika pembayaran belum kami terima sampai batas waktu, pesanan berstatus "${STATUS.EXPIRED}", karya kembali tersedia untuk umum, dan Anda menerima email pemberitahuan. Untuk membeli lagi, buat pesanan baru selama karya masih tersedia.`,
          ),
          p(
            "Pembayaran yang baru masuk setelah batas waktu diatur di bagian ",
            pageLink("returns", { text: "Pembayaran setelah batas waktu", anchor: "pembayaran-terlambat" }),
            " halaman Pengembalian.",
          ),
        ],
      },
      {
        id: "pembayaran",
        title: "Pembayaran",
        blocks: [
          list(
            "Pembayaran diproses oleh Midtrans, penyedia layanan pembayaran, di halaman pembayaran Midtrans. Metode yang bisa dipakai adalah yang tampil di halaman itu (misalnya virtual account bank, QRIS, atau dompet digital).",
            "Data kartu atau rekening Anda dimasukkan langsung di Midtrans; situs ini tidak menerima maupun menyimpannya.",
            `Pembayaran dianggap sah setelah Midtrans mengonfirmasi pembayaran berhasil. Status pesanan lalu berubah menjadi "${STATUS.PAID}" dan Anda menerima email konfirmasi.`,
            "Jika pembayaran gagal, Anda masih bisa mencoba lagi atau memakai metode lain sampai batas waktu.",
            "Pembayaran pesanan di situs ini hanya lewat Midtrans. Jika ada yang meminta Anda mentransfer ke rekening lain atas nama pesanan di situs ini, jangan membayar dan hubungi kami.",
          ),
        ],
      },
      {
        id: "pengiriman",
        title: "Pengemasan dan pengiriman",
        blocks: [
          list(
            "Kami mengemas karya setelah pembayaran terkonfirmasi, dalam [ISI: lama proses pengemasan, mis. 1-3 hari kerja].",
            "Karya dikirim lewat [ISI: kurir yang dipakai] ke alamat yang Anda isi saat checkout. Nomor resi dikirim lewat email dan tampil di halaman status pesanan.",
            "Lama perjalanan paket mengikuti layanan kurir dan jarak tujuan.",
            "Periksa alamat dan nomor WhatsApp sebelum membayar. Jika ada yang salah, segera hubungi kami sebelum karya dikirim.",
          ),
        ],
      },
      {
        id: "risiko-pengiriman",
        title: "Risiko pengiriman dan asuransi",
        blocks: [
          p("[ISI: apakah paket diasuransikan, siapa yang menanggung biaya asuransi, dan apa yang dilakukan jika paket hilang di perjalanan]"),
          p(
            "Jika karya rusak saat pengiriman, ikuti ",
            pageLink("returns", { text: "cara mengajukan pengembalian", anchor: "cara-mengajukan" }),
            ". Rekam video saat membuka paket supaya laporan mudah diperiksa.",
          ),
        ],
      },
      {
        id: "pembatalan",
        title: "Pembatalan",
        blocks: [
          list(
            `Sebelum membayar: Anda tidak perlu melakukan apa pun. Pesanan yang tidak dibayar sampai batas waktu otomatis berstatus "${STATUS.EXPIRED}". Anda juga bisa meminta kami membatalkannya lebih awal.`,
            `Kami dapat membatalkan pesanan yang belum dibayar, misalnya atas permintaan Anda atau karena ada kesalahan data karya. Pesanan berstatus "${STATUS.CANCELLED}", tidak ada tagihan, dan Anda menerima email pemberitahuan.`,
            ["Setelah membayar: pembatalan dan pengembalian dana mengikuti kebijakan ", pageLink("returns"), "."],
            "Jika setelah pembayaran kami tidak dapat mengirim karya (misalnya karya rusak sebelum dikirim), kami menghubungi Anda dan mengembalikan dana penuh.",
          ),
        ],
      },
      {
        id: "hak-cipta",
        title: "Hak cipta",
        blocks: [
          list(
            "Hak cipta atas setiap karya tetap milik seniman. Membeli karya fisik tidak memindahkan hak cipta maupun hak untuk memperbanyak karya.",
            "Anda bebas memajang, menyimpan, menghadiahkan, atau menjual kembali karya fisik yang Anda beli.",
            "Anda boleh memotret karya dan membagikannya untuk keperluan pribadi, misalnya di media sosial, dengan menyebut nama seniman.",
            "Mencetak ulang, membuat merchandise, atau memakai gambar karya untuk keperluan komersial memerlukan izin tertulis dari seniman.",
            "Kami tetap boleh menampilkan foto dan video karya, termasuk proses pembuatannya, di galeri, portofolio, dan media sosial kami.",
          ),
        ],
      },
      {
        id: "hukum",
        title: "Hukum yang berlaku",
        blocks: [
          p(
            "Ketentuan ini tunduk pada hukum Republik Indonesia. Jika ada masalah dengan pesanan, hubungi kami lebih dulu; kami mengutamakan penyelesaian secara musyawarah.",
          ),
        ],
      },
      {
        id: "perubahan",
        title: "Perubahan ketentuan",
        blocks: [
          p(
            "Kami dapat memperbarui ketentuan ini sewaktu-waktu. Tanggal pembaruan terakhir tertera di bagian atas halaman. Pesanan yang sudah dibuat mengikuti ketentuan yang berlaku saat pesanan dibuat.",
          ),
        ],
      },
      {
        id: "kontak",
        title: "Kontak",
        blocks: [
          p(`Hubungi kami untuk pertanyaan tentang karya atau pesanan. Sebutkan kode pesanan (diawali ${ORDER_CODE_PREFIX}-) supaya kami cepat menemukannya.`),
          contactBlock(ctx),
        ],
      },
    ],
  };
}
