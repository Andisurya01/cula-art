import "server-only";
// Pintu data PUBLIK toko (keranjang, checkout, status pesanan). Hanya field yang boleh dilihat pembeli;
// halaman status pesanan hanya lewat token acak dan tidak menampilkan alamat lengkap, email, atau WhatsApp.

import type { OrderStatus } from "@prisma/client";
import type { GalleryImage } from "@/features/gallery/dto";
import { db } from "@/lib/db";
import { routes } from "@/lib/routes";
import { isStatusTokenShape } from "./codes";
import { paymentConfig, type PaymentMode } from "./config";
import { getShopSettings } from "./orders";
import { provinceName } from "./provinces";
import { needsRefundAttention, unbuyableReason, type UnbuyableReason } from "./rules";

export type CartItemView = {
  /** Slug yang tersimpan di keranjang. */
  requestedSlug: string;
  /** Slug terbaru (beda jika judul karya diganti); null jika karya tidak ditemukan. */
  slug: string | null;
  title: string | null;
  cover: GalleryImage | null;
  /** Hanya terisi jika karya bisa dibeli. */
  priceIdr: number | null;
  buyable: boolean;
  reason: UnbuyableReason | null;
};

export type CartView = { shopEnabled: boolean; paymentReady: boolean; items: CartItemView[] };

/** Isi keranjang dibaca ulang dari server (S2): judul, harga, dan ketersediaan terbaru. */
export async function getCartView(slugs: readonly string[]): Promise<CartView> {
  const shop = await getShopSettings();
  const select = {
    slug: true,
    title: true,
    visibility: true,
    availability: true,
    showPrice: true,
    priceIdr: true,
    images: {
      where: { isProcess: false },
      orderBy: [{ isCover: "desc" as const }, { order: "asc" as const }],
      take: 1,
      select: { storageKey: true, width: true, height: true, alt: true },
    },
  };
  const direct = slugs.length ? await db.artwork.findMany({ where: { slug: { in: [...slugs] } }, select }) : [];
  const bySlug = new Map(direct.map((row) => [row.slug, row]));
  const missing = slugs.filter((slug) => !bySlug.has(slug));
  const redirects = missing.length
    ? await db.artworkSlugRedirect.findMany({ where: { oldSlug: { in: missing } }, select: { oldSlug: true, artwork: { select } } })
    : [];
  const byOld = new Map(redirects.map((r) => [r.oldSlug, r.artwork]));

  const items = slugs.map((requestedSlug): CartItemView => {
    const row = bySlug.get(requestedSlug) ?? byOld.get(requestedSlug) ?? null;
    const reason = unbuyableReason(row, shop.enabled);
    if (!row || row.visibility !== "PUBLISHED") {
      return { requestedSlug, slug: null, title: null, cover: null, priceIdr: null, buyable: false, reason: "not_found" };
    }
    const image = row.images[0];
    return {
      requestedSlug,
      slug: row.slug,
      title: row.title,
      cover: image ? { src: routes.media(image.storageKey), width: image.width, height: image.height, alt: image.alt.trim() || row.title } : null,
      priceIdr: reason === null ? row.priceIdr : null,
      buyable: reason === null,
      reason,
    };
  });
  return { shopEnabled: shop.enabled, paymentReady: paymentConfig().ready, items };
}

export type CheckoutZone = { name: string; feeIdr: number; provinces: string[] };

export type CheckoutOptions = {
  shopEnabled: boolean;
  paymentReady: boolean;
  /** "mock" = mode uji (tampilkan penanda "Mode uji, tanpa uang sungguhan"). */
  paymentMode: PaymentMode | null;
  paymentWindowMin: number;
  zones: CheckoutZone[];
};

/** Pilihan checkout: zona aktif (provinsi + tarif) supaya ongkir langsung terlihat; dihitung ulang di server. */
export async function getCheckoutOptions(): Promise<CheckoutOptions> {
  const [shop, zones] = await Promise.all([
    getShopSettings(),
    db.shippingZone.findMany({ where: { isActive: true }, orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);
  const config = paymentConfig();
  return {
    shopEnabled: shop.enabled,
    paymentReady: config.ready,
    paymentMode: config.ready ? config.mode : null,
    paymentWindowMin: shop.paymentWindowMin,
    zones: zones.map((z) => ({ name: z.name, feeIdr: z.feeIdr, provinces: z.provinces })),
  };
}

export type OrderStatusView = {
  code: string;
  status: OrderStatus;
  createdAt: Date;
  expiresAt: Date;
  paidAt: Date | null;
  shippedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  courier: string | null;
  trackingNumber: string | null;
  /** Ringkas, tanpa alamat lengkap/kontak: tautan status bisa saja diteruskan ke orang lain. */
  recipient: { name: string; city: string; province: string };
  items: { title: string; slug: string; priceIdr: number; imageSrc: string | null }[];
  subtotalIdr: number;
  shippingIdr: number;
  totalIdr: number;
  shippingZone: string;
  /** Tombol "Bayar sekarang" (menunggu pembayaran dan belum lewat batas waktu). */
  paymentUrl: string | null;
  /** Batas bayar sudah lewat, status menunggu konfirmasi akhir. */
  pastDeadline: boolean;
  /** Pembayaran diterima setelah pesanan tidak aktif: pemilik akan mengembalikan dana. */
  needsRefund: boolean;
  paymentMode: PaymentMode | null;
};

/** Status pesanan lewat token (S7). Token salah bentuk atau tidak dikenal → null (404). */
export async function getOrderStatusView(token: string, now = new Date()): Promise<OrderStatusView | null> {
  if (!isStatusTokenShape(token)) return null;
  const order = await db.order.findUnique({
    where: { statusToken: token },
    select: {
      code: true,
      status: true,
      createdAt: true,
      expiresAt: true,
      paidAt: true,
      shippedAt: true,
      completedAt: true,
      cancelledAt: true,
      courier: true,
      trackingNumber: true,
      buyerName: true,
      city: true,
      province: true,
      subtotalIdr: true,
      shippingIdr: true,
      totalIdr: true,
      shippingZone: true,
      items: { orderBy: { createdAt: "asc" }, select: { title: true, slug: true, priceIdr: true, imageKey: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 1, select: { redirectUrl: true, providerStatus: true } },
    },
  });
  if (!order) return null;
  const payment = order.payments[0] ?? null;
  const pastDeadline = order.status === "PENDING_PAYMENT" && now.getTime() >= order.expiresAt.getTime();
  const config = paymentConfig();
  return {
    code: order.code,
    status: order.status,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    paidAt: order.paidAt,
    shippedAt: order.shippedAt,
    completedAt: order.completedAt,
    cancelledAt: order.cancelledAt,
    courier: order.courier,
    trackingNumber: order.trackingNumber,
    recipient: { name: order.buyerName, city: order.city, province: provinceName(order.province) },
    items: order.items.map((item) => ({
      title: item.title,
      slug: item.slug,
      priceIdr: item.priceIdr,
      imageSrc: item.imageKey ? routes.media(item.imageKey) : null,
    })),
    subtotalIdr: order.subtotalIdr,
    shippingIdr: order.shippingIdr,
    totalIdr: order.totalIdr,
    shippingZone: order.shippingZone,
    paymentUrl: order.status === "PENDING_PAYMENT" && !pastDeadline ? (payment?.redirectUrl ?? null) : null,
    pastDeadline,
    needsRefund: needsRefundAttention(order.status, payment?.providerStatus ?? null),
    paymentMode: config.ready ? config.mode : null,
  };
}

/** Id pesanan dari token (untuk aksi publik "Cek status"); null jika tidak dikenal. */
export async function findOrderIdByToken(token: string): Promise<string | null> {
  if (!isStatusTokenShape(token)) return null;
  const row = await db.order.findUnique({ where: { statusToken: token }, select: { id: true } });
  return row?.id ?? null;
}

