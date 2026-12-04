import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatWib } from "@/lib/date";
import { routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/site";
import { generateStorageKey, readStoredFile, saveFile } from "@/lib/storage";
import { fail, fromZodError, ok } from "@/lib/action";
import { isMidtransRedirectUrl, paymentConfig, type PaymentConfig } from "./config";
import { sendOrderEmail } from "./email/send";
import { createSnapTransaction, type SnapRequest } from "./midtrans";
import { expireOverdueOrders } from "./payments";
import { computeOrderTotals, resolveShippingZone } from "./pricing";
import { takeCheckoutAttempt } from "./rate-limit";
import { revalidateShop, runAfterResponse } from "./revalidate";
import { isBuyable } from "./rules";
import { checkoutSchema, type CheckoutInput } from "./schema";
import { generateOrderCode, generateStatusToken } from "./codes";
import { cancelUnpaidOrder } from "./transitions";

// Membuat pesanan dari checkout tamu (S3, S4). Urutan: validasi → toko aktif + pembayaran siap → batas
// laju → bebaskan reservasi kedaluwarsa → baca harga dari DB → reservasi atomik → transaksi Midtrans.

export type PlaceOrderData = {
  code: string;
  /** Halaman status pesanan (relatif). */
  statusUrl: string;
  /** Halaman bayar: Midtrans (absolut, https) atau halaman bayar tiruan (relatif). */
  paymentUrl: string;
};

export type PlaceOrderResult =
  | { ok: true; data: PlaceOrderData }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string[]>;
      /** Slug yang sudah tidak bisa dibeli (ditandai di keranjang). */
      unavailable?: string[];
    };

type ReadyConfig = Extract<PaymentConfig, { ready: true }>;

export const SHOP_CLOSED = "Toko sedang tutup. Hubungi kami untuk membeli karya ini.";
export const PAYMENT_UNAVAILABLE = "Pembayaran online belum tersedia. Hubungi kami untuk membeli karya ini.";
export const RATE_LIMITED = "Terlalu banyak percobaan checkout. Coba lagi beberapa menit lagi.";
export const NO_SHIPPING_ZONE = "Pengiriman ke provinsi ini belum tersedia. Hubungi kami untuk mengatur pengiriman.";
export const ITEMS_UNAVAILABLE = "Sebagian karya sudah tidak tersedia. Periksa lagi keranjangmu.";
export const PAYMENT_CREATE_FAILED = "Pembayaran belum bisa dibuat. Coba lagi sebentar lagi.";
/** Pesanan menunggu bayar per email: cukup untuk pembeli asli, membatasi penahanan stok dan email massal. */
export const MAX_PENDING_PER_EMAIL = 2;
export const TOO_MANY_PENDING =
  "Masih ada pesanan menunggu pembayaran untuk email ini. Selesaikan pembayarannya (tautan ada di email), atau tunggu sampai batas bayarnya lewat.";

class ReservationConflict extends Error {}

const artworkSelect = {
  id: true,
  slug: true,
  title: true,
  visibility: true,
  availability: true,
  showPrice: true,
  priceIdr: true,
  images: {
    where: { isProcess: false },
    orderBy: [{ isCover: "desc" }, { order: "asc" }],
    take: 1,
    select: { storageKey: true },
  },
} as const satisfies Prisma.ArtworkSelect;

type ArtworkRow = Prisma.ArtworkGetPayload<{ select: typeof artworkSelect }>;

/** Slug keranjang → karya (slug lama ikut lewat ArtworkSlugRedirect). Urutan mengikuti `slugs`. */
export async function resolveCartArtworks(slugs: readonly string[]): Promise<Map<string, ArtworkRow>> {
  const direct = await db.artwork.findMany({ where: { slug: { in: [...slugs] } }, select: artworkSelect });
  const bySlug = new Map(direct.map((row) => [row.slug, row]));
  const missing = slugs.filter((slug) => !bySlug.has(slug));
  const out = new Map<string, ArtworkRow>();
  if (missing.length > 0) {
    const redirects = await db.artworkSlugRedirect.findMany({
      where: { oldSlug: { in: missing } },
      select: { oldSlug: true, artwork: { select: artworkSelect } },
    });
    for (const r of redirects) out.set(r.oldSlug, r.artwork);
  }
  for (const slug of slugs) {
    const row = bySlug.get(slug);
    if (row) out.set(slug, row);
  }
  return out;
}

export async function getShopSettings(): Promise<{ enabled: boolean; paymentWindowMin: number; siteName: string }> {
  const row = await db.setting.findUnique({
    where: { id: "default" },
    select: { shopEnabled: true, paymentWindowMin: true, siteName: true },
  });
  return {
    enabled: row?.shopEnabled ?? false,
    paymentWindowMin: row?.paymentWindowMin ?? 60,
    siteName: row?.siteName?.trim() || "Galeri & Studio Karya",
  };
}

/** Salin file cover per item (key baru), supaya foto pesanan tetap ada walau foto karya dihapus (S11). */
async function snapshotItemImages(items: { id: string; sourceKey: string | null }[]): Promise<void> {
  for (const item of items) {
    if (!item.sourceKey) continue;
    try {
      const data = await readStoredFile(item.sourceKey);
      if (!data) continue;
      const key = generateStorageKey("webp");
      await saveFile(key, data);
      await db.orderItem.update({ where: { id: item.id }, data: { imageKey: key } });
    } catch {
      // Foto hanya pelengkap; pesanan tetap sah tanpa salinan foto.
    }
  }
}

function snapRequest(
  order: { code: string; statusToken: string; totalIdr: number; shippingIdr: number; shippingZone: string; createdAt: Date },
  input: CheckoutInput,
  items: { slug: string; title: string; priceIdr: number }[],
  windowMin: number,
): SnapRequest {
  const itemDetails = items.map((item) => ({ id: item.slug.slice(0, 50), price: item.priceIdr, quantity: 1, name: item.title.slice(0, 50) }));
  if (order.shippingIdr > 0) {
    itemDetails.push({ id: "ongkir", price: order.shippingIdr, quantity: 1, name: `Ongkos kirim ${order.shippingZone}`.slice(0, 50) });
  }
  return {
    transaction_details: { order_id: order.code, gross_amount: order.totalIdr },
    item_details: itemDetails,
    // Data minimum untuk pembayaran (S10): tanpa alamat pengiriman.
    customer_details: { first_name: input.name.slice(0, 255), email: input.email, phone: input.phone },
    expiry: { start_time: formatWib(order.createdAt, "yyyy-MM-dd HH:mm:ss xx"), unit: "minute", duration: windowMin },
    callbacks: { finish: absoluteUrl(routes.gallery.order(order.statusToken)) },
  };
}

async function createPayment(
  config: ReadyConfig,
  order: { id: string; code: string; statusToken: string; totalIdr: number; shippingIdr: number; shippingZone: string; createdAt: Date },
  input: CheckoutInput,
  items: { slug: string; title: string; priceIdr: number }[],
  windowMin: number,
): Promise<string> {
  let redirectUrl: string;
  if (config.mode === "mock") {
    redirectUrl = routes.gallery.mockPayment(order.statusToken);
  } else {
    const snap = await createSnapTransaction(config, snapRequest(order, input, items, windowMin));
    if (!isMidtransRedirectUrl(snap.redirectUrl)) throw new Error("redirect_url Midtrans tidak dikenal");
    redirectUrl = snap.redirectUrl;
  }
  await db.payment.create({
    data: {
      orderId: order.id,
      provider: config.mode === "mock" ? "MOCK" : "MIDTRANS",
      providerOrderId: order.code,
      redirectUrl,
      grossAmountIdr: order.totalIdr,
    },
  });
  return redirectUrl;
}

/**
 * Checkout tamu. `input` dari client hanya berisi data pembeli dan slug; harga, ongkir, dan total
 * dihitung ulang di sini dari database. Dua checkout bersamaan untuk karya yang sama: hanya satu yang
 * berhasil memesan (reservasi `updateMany` dengan syarat Tersedia + harga sama).
 */
export async function createOrder(
  input: unknown,
  meta: { ip: string },
  now = new Date(),
): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return fromZodError(parsed.error);
  const data = parsed.data;

  const shop = await getShopSettings();
  if (!shop.enabled) return fail(SHOP_CLOSED);
  const config = paymentConfig();
  if (!config.ready) return fail(PAYMENT_UNAVAILABLE);
  if (!(await takeCheckoutAttempt(meta.ip, now))) return fail(RATE_LIMITED);

  await expireOverdueOrders(now);

  const pendingForEmail = await db.order.count({
    where: { status: "PENDING_PAYMENT", buyerEmail: { equals: data.email, mode: "insensitive" } },
  });
  if (pendingForEmail >= MAX_PENDING_PER_EMAIL) {
    return { ok: false, error: TOO_MANY_PENDING, fieldErrors: { email: [TOO_MANY_PENDING] } };
  }

  const zones = await db.shippingZone.findMany({ where: { isActive: true } });
  const zone = resolveShippingZone(data.province, zones);
  if (!zone) return { ok: false, error: NO_SHIPPING_ZONE, fieldErrors: { province: [NO_SHIPPING_ZONE] } };

  const found = await resolveCartArtworks(data.items);
  const artworks: ArtworkRow[] = [];
  const unavailable: string[] = [];
  for (const slug of data.items) {
    const row = found.get(slug);
    if (row && isBuyable(row, shop.enabled) && !artworks.some((a) => a.id === row.id)) artworks.push(row);
    else unavailable.push(slug);
  }
  if (unavailable.length > 0) return { ok: false, error: ITEMS_UNAVAILABLE, unavailable };

  const items = artworks.map((a) => ({ artworkId: a.id, slug: a.slug, title: a.title, priceIdr: a.priceIdr as number, sourceKey: a.images[0]?.storageKey ?? null }));
  const totals = computeOrderTotals(items, zone.feeIdr);
  const expiresAt = new Date(now.getTime() + shop.paymentWindowMin * 60_000);

  let order: { id: string; code: string; statusToken: string; createdAt: Date; items: { id: string; artworkId: string | null }[] } | null = null;
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    try {
      order = await db.$transaction(async (tx) => {
        // Reservasi atomik: hanya karya yang MASIH Tersedia, terbit, dan berharga sama yang berubah.
        const reserved = await tx.artwork.updateMany({
          where: {
            OR: items.map((item) => ({ id: item.artworkId, priceIdr: item.priceIdr })),
            visibility: "PUBLISHED",
            availability: "AVAILABLE",
            showPrice: true,
          },
          data: { availability: "RESERVED" },
        });
        if (reserved.count !== items.length) throw new ReservationConflict();
        return tx.order.create({
          data: {
            code: generateOrderCode(now),
            statusToken: generateStatusToken(),
            buyerName: data.name,
            buyerEmail: data.email,
            buyerPhone: data.phone,
            address: data.address,
            province: data.province,
            city: data.city,
            district: data.district,
            postalCode: data.postalCode,
            note: data.note,
            ...totals,
            shippingZone: zone.name,
            expiresAt,
            createdAt: now,
            items: { create: items.map(({ artworkId, slug, title, priceIdr }) => ({ artworkId, slug, title, priceIdr })) },
            events: { create: { type: "CREATED", toStatus: "PENDING_PAYMENT", actor: "buyer", message: "Pesanan dibuat dari checkout" } },
          },
          select: { id: true, code: true, statusToken: true, createdAt: true, items: { select: { id: true, artworkId: true } } },
        });
      });
    } catch (error) {
      if (error instanceof ReservationConflict) {
        revalidateShop();
        return { ok: false, error: ITEMS_UNAVAILABLE, unavailable: [...data.items] };
      }
      // Kode pesanan bentrok (unik): coba lagi dengan kode baru.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
  }
  if (!order) return fail(PAYMENT_CREATE_FAILED);

  await snapshotItemImages(
    order.items.map((row) => ({ id: row.id, sourceKey: items.find((i) => i.artworkId === row.artworkId)?.sourceKey ?? null })),
  );

  let paymentUrl: string;
  try {
    paymentUrl = await createPayment(config, { ...order, ...totals, shippingZone: zone.name }, data, items, shop.paymentWindowMin);
  } catch (error) {
    // Tanpa pembayaran pesanan tidak bisa dilanjutkan: batalkan dan kembalikan karya ke Tersedia.
    console.error(`[toko] gagal membuat pembayaran ${order.code}:`, error instanceof Error ? error.message : "galat");
    await cancelUnpaidOrder(order.id, { actor: "system", message: "Dibatalkan otomatis: pembayaran gagal dibuat", notify: false });
    return fail(PAYMENT_CREATE_FAILED);
  }

  revalidateShop();
  const orderId = order.id;
  await runAfterResponse(async () => {
    await sendOrderEmail(orderId, "created");
  });
  return ok({ code: order.code, statusUrl: routes.gallery.order(order.statusToken), paymentUrl });
}
