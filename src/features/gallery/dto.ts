// Bentuk data publik Galeri (DTO). Hanya field yang boleh dilihat pengunjung; tidak ada id
// internal, status Draft, catatan Studio, berat, atau harga yang disembunyikan.

import type { Availability, Medium, Platform } from "@prisma/client";

export type GalleryImage = { src: string; width: number; height: number; alt: string };

export type GalleryArtworkCard = {
  slug: string;
  title: string;
  medium: Medium | null;
  year: number | null;
  availability: Availability;
  /** Hanya terisi jika `showPrice` dan karya tidak berstatus Koleksi pribadi. */
  priceIdr: number | null;
  cover: GalleryImage | null;
};

export type GalleryProcessLink = { platform: Platform; url: string };

export type GalleryArtworkDetail = GalleryArtworkCard & {
  summary: string | null;
  description: string | null;
  widthCm: number | null;
  heightCm: number | null;
  depthCm: number | null;
  materials: string | null;
  /** Foto karya jadi, cover lebih dulu. */
  images: GalleryImage[];
  /** Foto progres terpilih (bagian Proses). */
  processImages: GalleryImage[];
  /** Tautan post TikTok/Instagram dari konten Posted yang dipilih sebagai video proses. */
  processLinks: GalleryProcessLink[];
  publishedAt: Date | null;
  updatedAt: Date;
  /** Fase 8 (S1): toko aktif + Terbit + Tersedia + harga ditampilkan + harga > 0 → tombol Beli. */
  buyable: boolean;
};

/** Status toko untuk Galeri (ikon keranjang di header, tombol Beli). Tanpa konfigurasi pembayaran. */
export type GalleryShop = { enabled: boolean };

/** Ringkasan publik untuk pil statistik Beranda; hanya dihitung dari karya Terbit. */
export type GalleryStats = {
  /** Jumlah karya Terbit. */
  artworkCount: number;
  /** Medium yang punya karya Terbit, urut Gambar, Clay, Campuran. */
  mediums: Medium[];
  /** Tahun (kolom `year`) karya Terbit paling awal dan paling akhir; null jika belum ada. */
  firstYear: number | null;
  lastYear: number | null;
};

export type GalleryProfile = {
  siteName: string;
  tagline: string | null;
  bio: string | null;
  aboutText: string | null;
  avatarSrc: string | null;
  city: string | null;
  whatsapp: string | null;
  contactEmail: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
};
