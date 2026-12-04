// Teks UI halaman hukum (di luar isi halaman, yang ada di `content/*.ts`). Teks ini sengaja tidak menulis
// penanda isian itu sendiri, supaya tidak ikut terhitung atau disorot.

export const legalCopy = {
  eyebrow: "Informasi toko",
  updated: "Diperbarui",
  tocTitle: "Daftar isi",
  otherPages: "Informasi lain",
  placeholderHint: "Isian yang perlu dilengkapi pemilik toko",

  /** Halaman publik selama masih ada isian (keputusan pengguna 3 Des 2026): tanpa isi draf. */
  unavailable: {
    second: "sedang disiapkan",
    body: "Halaman ini sedang disiapkan dan belum bisa dibaca. Ada pertanyaan tentang karya atau cara membeli? Hubungi kami lewat halaman Tentang.",
    contact: "Hubungi kami",
    catalog: "Lihat karya",
    description: (title: string) => `Halaman ${title} sedang disiapkan.`,
  },

  /** Pratinjau draf di Studio (/studio/hukum/[halaman]). */
  preview: {
    back: "Pengaturan Toko",
    title: (label: string) => `Pratinjau: ${label}`,
    description: "Halaman hukum seperti yang akan dibaca pembeli. Isinya diubah di file kode, bukan di Studio.",
    openPublic: "Buka halaman publik",
    pagesLabel: "Halaman hukum",
    pageCount: (n: number) => (n === 0 ? "lengkap" : `${n} isian`),
    draftTitle: (n: number) => `Draf untuk ditinjau: ${n} isian belum lengkap`,
    draftEditIn: "Isian disorot di bawah. Ubah teksnya di",
    draftProfile: "Kota dan kontak diambil dari",
    draftProfileLink: "Pengaturan → Profil publik",
    draftEffect: "Selama masih ada isian, halaman publik tampil “belum tersedia” dan toko belum bisa dinyalakan.",
    readyTitle: "Lengkap",
    readyBody: "Tidak ada isian tersisa, jadi halaman ini sudah tampil untuk publik.",
    listTitle: (n: number) => `Daftar isian (${n})`,
    documentLabel: "Isi halaman",
  },
} as const;
