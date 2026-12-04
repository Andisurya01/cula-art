// Aturan toko yang dipakai Galeri, checkout, dan Studio (fungsi murni, aman di client).

import type { ArtworkVisibility, Availability, OrderStatus } from "@prisma/client";
import { MAX_ITEM_PRICE_IDR } from "./pricing";

export type BuyableInput = {
  visibility: ArtworkVisibility;
  availability: Availability;
  showPrice: boolean;
  priceIdr: number | null;
};

/** S1: bisa dibeli hanya jika toko aktif dan karya Terbit + Tersedia + harga ditampilkan + harga > 0. */
export function isBuyable(artwork: BuyableInput, shopEnabled: boolean): boolean {
  return (
    shopEnabled &&
    artwork.visibility === "PUBLISHED" &&
    artwork.availability === "AVAILABLE" &&
    artwork.showPrice &&
    artwork.priceIdr !== null &&
    artwork.priceIdr > 0 &&
    artwork.priceIdr <= MAX_ITEM_PRICE_IDR
  );
}

/** Alasan karya di keranjang tidak bisa dibeli (untuk penanda di /keranjang dan /checkout). */
export type UnbuyableReason = "shop_closed" | "reserved" | "sold" | "unavailable" | "not_found";

export function unbuyableReason(artwork: BuyableInput | null, shopEnabled: boolean): UnbuyableReason | null {
  if (!artwork || artwork.visibility !== "PUBLISHED") return "not_found";
  if (isBuyable(artwork, shopEnabled)) return null;
  if (!shopEnabled) return "shop_closed";
  if (artwork.availability === "RESERVED") return "reserved";
  if (artwork.availability === "SOLD") return "sold";
  return "unavailable";
}

export const UNBUYABLE_LABELS: Record<UnbuyableReason, string> = {
  shop_closed: "Toko sedang tutup",
  reserved: "Sedang dipesan orang lain",
  sold: "Sudah terjual",
  unavailable: "Tidak dijual",
  not_found: "Karya tidak ditemukan",
};

/**
 * Pembayaran berhasil di Midtrans, tetapi pesanan sudah tidak aktif (dibatalkan, atau kedaluwarsa dan
 * karyanya sudah dipesan orang lain): dana harus dikembalikan manual lewat dashboard Midtrans.
 */
export function needsRefundAttention(orderStatus: OrderStatus, providerStatus: string | null): boolean {
  return (
    (orderStatus === "CANCELLED" || orderStatus === "EXPIRED") &&
    (providerStatus === "settlement" || providerStatus === "capture")
  );
}
