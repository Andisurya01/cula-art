"use server";

// Server Action PUBLIK toko (tanpa login, seperti login-actions.ts). Setiap aksi memvalidasi input dengan
// Zod; harga dan total tidak pernah diterima dari client. Dicatat di inventaris require-admin.static.test.ts.

import type { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { getRequestMeta } from "@/features/auth/request-meta";
import { fail, ok, type ActionResult } from "@/lib/action";
import { CART_MAX_ITEMS } from "./cart";
import { createOrder, type PlaceOrderResult } from "./orders";
import { expireOverdueOrders, syncOrderPayment } from "./payments";
import { findOrderIdByToken, getCartView, type CartView } from "./queries";
import { cartSlugSchema } from "./schema";
import { db } from "@/lib/db";

const cartInputSchema = z.array(cartSlugSchema).max(CART_MAX_ITEMS);

/** Isi keranjang terbaru dari server (judul, harga, ketersediaan). Slug tidak sah → ditolak. */
export async function loadCart(slugs: unknown): Promise<ActionResult<CartView>> {
  const parsed = cartInputSchema.safeParse(slugs);
  if (!parsed.success) return fail("Isi keranjang tidak valid");
  await expireOverdueOrders();
  return ok(await getCartView(parsed.data));
}

/** Checkout tamu (S3). Berhasil → URL halaman bayar (Midtrans atau tiruan) dan URL status pesanan. */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const { ip } = await getRequestMeta();
  return createOrder(input, { ip });
}

/** "Cek status" di halaman status pesanan: sinkron ke Status API Midtrans (dibatasi per 10 detik). */
export async function refreshOrderStatus(token: unknown): Promise<ActionResult<{ status: OrderStatus }>> {
  if (typeof token !== "string") return fail("Pesanan tidak ditemukan");
  const orderId = await findOrderIdByToken(token);
  if (!orderId) return fail("Pesanan tidak ditemukan");
  const result = await syncOrderPayment(orderId);
  if (result === "error") return fail("Status pembayaran belum bisa dicek. Coba lagi sebentar lagi.");
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } });
  return ok({ status: order.status });
}
