// Integrasi toko ke database test (langkah 3 Fase 8): reservasi atomik, harga dari server, notifikasi
// pembayaran (signature, idempoten, Status API), kedaluwarsa, pembayaran terlambat, dan aksi Studio.

import { readdir, rm } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Availability } from "@prisma/client";
import { db, resetDatabase } from "@/test/db";
import { generateStorageKey, saveFile } from "@/lib/storage";
import { isLocalSiteUrl, paymentConfig } from "./config";
import { midtransSignature } from "./midtrans-signature";
import { simulatePayment } from "./mock-payment";
import {
  createOrder,
  ITEMS_UNAVAILABLE,
  NO_SHIPPING_ZONE,
  PAYMENT_CREATE_FAILED,
  PAYMENT_UNAVAILABLE,
  RATE_LIMITED,
  SHOP_CLOSED,
  TOO_MANY_PENDING,
} from "./orders";
import { expireOverdueOrders, receivePaymentNotification, syncOrderPayment } from "./payments";
import { getOrderStatusView } from "./queries";
import { advancePaidOrder, cancelUnpaidOrder, LATE_PAYMENT_REFUND_NOTE } from "./transitions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const IP = "203.0.113.7";

async function seedShop(options: { enabled?: boolean } = {}) {
  await db.setting.create({ data: { id: "default", shopEnabled: options.enabled ?? true, paymentWindowMin: 60, siteName: "Galeri Uji" } });
  await db.shippingZone.create({ data: { name: "Jawa", provinces: ["JB", "JT", "JK"], feeIdr: 25_000, order: 0 } });
}

async function artwork(slug: string, over: { priceIdr?: number; availability?: Availability; showPrice?: boolean } = {}) {
  const key = generateStorageKey("webp");
  await saveFile(key, new Uint8Array([1, 2, 3, 4]));
  return db.artwork.create({
    data: {
      slug,
      title: `Karya ${slug}`,
      medium: "CLAY",
      year: 2026,
      visibility: "PUBLISHED",
      publishedAt: new Date(),
      availability: over.availability ?? "AVAILABLE",
      priceIdr: over.priceIdr ?? 1_500_000,
      showPrice: over.showPrice ?? true,
      images: { create: { storageKey: key, width: 800, height: 1000, alt: "foto", isCover: true } },
    },
  });
}

const buyer = (items: string[], over: Record<string, unknown> = {}) => ({
  name: "Budi Santoso",
  email: "budi@contoh.id",
  phone: "081234567890",
  address: "Jl. Melati No. 5, RT 01/RW 02",
  province: "JB",
  city: "Bandung",
  district: "Coblong",
  postalCode: "40132",
  note: "",
  items,
  agreeTerms: true,
  ...over,
});

async function availabilityOf(slug: string) {
  return (await db.artwork.findUniqueOrThrow({ where: { slug }, select: { availability: true } })).availability;
}

async function onlyOrder() {
  return db.order.findFirstOrThrow({ include: { items: true, events: { orderBy: { createdAt: "asc" } }, payments: true } });
}

function signed(fields: { order_id: string; status_code: string; gross_amount: string }, transaction_status: string, key = paymentConfig().ready ? (paymentConfig() as { serverKey: string }).serverKey : "") {
  return { ...fields, transaction_status, fraud_status: "accept", payment_type: "bank_transfer", signature_key: midtransSignature(fields, key) };
}

async function outboxFiles(): Promise<string[]> {
  try {
    return (await readdir(process.env.MAIL_OUTBOX_DIR!)).filter((f) => f.endsWith(".eml"));
  } catch {
    return [];
  }
}

beforeEach(async () => {
  await resetDatabase();
  await rm(process.env.MAIL_OUTBOX_DIR!, { recursive: true, force: true });
  process.env.PAYMENT_MOCK = "1";
  process.env.MIDTRANS_SERVER_KEY = "";
  process.env.MIDTRANS_IS_PRODUCTION = "";
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createOrder (mode uji)", () => {
  it("membuat pesanan, memesan karya, menghitung total dari DB, menyalin foto, dan menulis email", async () => {
    await seedShop();
    await artwork("naga", { priceIdr: 1_500_000 });
    await artwork("kucing", { priceIdr: 750_000 });

    // Harga/total palsu dari client diabaikan.
    const result = await createOrder(buyer(["naga", "kucing"], { totalIdr: 1, subtotalIdr: 1, priceIdr: 1 }), { ip: IP });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.code).toMatch(/^GSK-\d{6}-[A-Z0-9]{4}$/);
    expect(result.data.paymentUrl).toMatch(/^\/pesanan\/[A-Za-z0-9_-]{22}\/bayar-uji$/);

    const order = await onlyOrder();
    expect(order).toMatchObject({
      status: "PENDING_PAYMENT",
      subtotalIdr: 2_250_000,
      shippingIdr: 25_000,
      totalIdr: 2_275_000,
      shippingZone: "Jawa",
      buyerPhone: "6281234567890",
    });
    expect(order.expiresAt.getTime() - order.createdAt.getTime()).toBe(60 * 60_000);
    expect(order.items.map((i) => i.priceIdr).sort((a, b) => a - b)).toEqual([750_000, 1_500_000]);
    expect(order.items.every((i) => i.imageKey && /^[0-9a-f]{32}\.webp$/.test(i.imageKey))).toBe(true);
    expect(order.payments).toEqual([expect.objectContaining({ provider: "MOCK", providerOrderId: order.code, grossAmountIdr: 2_275_000 })]);
    expect(await availabilityOf("naga")).toBe("RESERVED");
    expect(await availabilityOf("kucing")).toBe("RESERVED");
    expect(order.events.map((e) => e.type)).toEqual(["CREATED", "EMAIL_SENT"]);
    expect(await outboxFiles()).toHaveLength(1);
  });

  it("dua checkout bersamaan untuk satu karya: hanya satu yang berhasil", async () => {
    await seedShop();
    await artwork("naga");
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => createOrder(buyer(["naga"], { email: `pembeli${i}@contoh.id` }), { ip: `198.51.100.${i}` })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    for (const r of results.filter((r) => !r.ok)) expect(r).toMatchObject({ ok: false, error: ITEMS_UNAVAILABLE });
    expect(await db.order.count()).toBe(1);
    expect(await availabilityOf("naga")).toBe("RESERVED");
  });

  it("karya yang tidak bisa dibeli ditolak dan ditandai; tidak ada yang dipesan", async () => {
    await seedShop();
    await artwork("naga");
    await artwork("terjual", { availability: "SOLD" });
    await artwork("tanpa-harga", { showPrice: false });
    const result = await createOrder(buyer(["naga", "terjual", "tanpa-harga", "tidak-ada"]), { ip: IP });
    expect(result).toMatchObject({ ok: false, error: ITEMS_UNAVAILABLE, unavailable: ["terjual", "tanpa-harga", "tidak-ada"] });
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
    expect(await db.order.count()).toBe(0);
  });

  it("toko nonaktif, pembayaran belum diatur, provinsi tanpa zona, dan input tidak valid ditolak", async () => {
    await seedShop({ enabled: false });
    await artwork("naga");
    expect(await createOrder(buyer(["naga"]), { ip: IP })).toMatchObject({ ok: false, error: SHOP_CLOSED });

    await db.setting.update({ where: { id: "default" }, data: { shopEnabled: true } });
    process.env.PAYMENT_MOCK = "";
    expect(await createOrder(buyer(["naga"]), { ip: IP })).toMatchObject({ ok: false, error: PAYMENT_UNAVAILABLE });

    process.env.PAYMENT_MOCK = "1";
    expect(await createOrder(buyer(["naga"], { province: "PA" }), { ip: IP })).toMatchObject({ ok: false, error: NO_SHIPPING_ZONE });
    expect(await createOrder(buyer(["naga"], { agreeTerms: false }), { ip: IP })).toMatchObject({ ok: false });
    expect(await db.order.count()).toBe(0);
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
  });

  it("PAYMENT_MOCK diblokir bersama MIDTRANS_IS_PRODUCTION=true; kunci production di mode sandbox ditolak", async () => {
    process.env.MIDTRANS_IS_PRODUCTION = "true";
    expect(paymentConfig()).toMatchObject({ ready: false });
    process.env.PAYMENT_MOCK = "";
    process.env.MIDTRANS_IS_PRODUCTION = "";
    process.env.MIDTRANS_SERVER_KEY = "Mid-server-ini-kunci-production";
    expect(paymentConfig()).toMatchObject({ ready: false });
    process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-uji";
    expect(paymentConfig()).toMatchObject({ ready: true, mode: "sandbox" });
  });

  it("PAYMENT_MOCK hanya untuk situs lokal (SITE_URL localhost/.test)", async () => {
    const site = process.env.SITE_URL;
    try {
      process.env.SITE_URL = "https://galeri-karya.com";
      expect(paymentConfig()).toMatchObject({ ready: false });
      process.env.SITE_URL = "http://localhost:3100";
      expect(paymentConfig()).toMatchObject({ ready: true, mode: "mock" });
    } finally {
      process.env.SITE_URL = site;
    }
    expect(["", "http://127.0.0.1:3000", "http://[::1]:3000", "https://galeri.test", "http://app.localhost"].map(isLocalSiteUrl)).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(["https://contoh.com", "https://test.contoh.com", "bukan url"].map(isLocalSiteUrl)).toEqual([false, false, false]);
  });

  it("maks. 2 pesanan menunggu bayar per email (huruf besar/kecil sama); setelah dibayar boleh lagi", async () => {
    await seedShop();
    for (const slug of ["a", "b", "c"]) await artwork(slug);
    expect((await createOrder(buyer(["a"]), { ip: IP })).ok).toBe(true);
    expect((await createOrder(buyer(["b"]), { ip: IP })).ok).toBe(true);
    const third = await createOrder(buyer(["c"], { email: "BUDI@contoh.id" }), { ip: IP });
    expect(third).toMatchObject({ ok: false, error: TOO_MANY_PENDING, fieldErrors: { email: [TOO_MANY_PENDING] } });
    expect(await availabilityOf("c")).toBe("AVAILABLE");
    expect((await createOrder(buyer(["c"], { email: "lain@contoh.id" }), { ip: IP })).ok).toBe(true);
  });

  it("pembatasan laju per IP", async () => {
    await seedShop();
    for (let i = 0; i < 10; i++) {
      const r = await createOrder(buyer([`tidak-ada-${i}`]), { ip: IP });
      expect(r).toMatchObject({ ok: false, error: ITEMS_UNAVAILABLE });
    }
    expect(await createOrder(buyer(["apa-saja"]), { ip: IP })).toMatchObject({ ok: false, error: RATE_LIMITED });
    // IP lain tidak terkena.
    expect(await createOrder(buyer(["apa-saja"]), { ip: "198.51.100.99" })).toMatchObject({ error: ITEMS_UNAVAILABLE });
  });
});

async function placed(slugs = ["naga"]) {
  await seedShop();
  for (const slug of slugs) await artwork(slug);
  const result = await createOrder(buyer(slugs), { ip: IP });
  if (!result.ok) throw new Error(result.error);
  const order = await onlyOrder();
  const token = result.data.statusUrl.split("/").pop()!;
  const fields = { order_id: order.code, status_code: "200", gross_amount: `${order.totalIdr}.00` };
  return { order, token, fields };
}

describe("notifikasi pembayaran (mode uji)", () => {
  it("signature salah atau kosong ditolak tanpa mengubah apa pun", async () => {
    const { order, fields } = await placed();
    const wrong = await receivePaymentNotification({ ...signed(fields, "settlement", "kunci-salah") });
    expect(wrong.httpStatus).toBe(401);
    const missing = await receivePaymentNotification({ ...fields, transaction_status: "settlement" });
    expect(missing.httpStatus).toBe(400);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING_PAYMENT");
    expect(await availabilityOf("naga")).toBe("RESERVED");
  });

  it("lunas → PAID, karya Terjual, email dibayar + ke pemilik; notifikasi ganda (juga bersamaan) tidak dobel", async () => {
    const { order, fields } = await placed();
    const payload = signed(fields, "settlement");
    const results = await Promise.all([1, 2, 3].map(() => receivePaymentNotification(payload)));
    expect(results.every((r) => r.httpStatus === 200)).toBe(true);
    expect((await receivePaymentNotification(payload)).httpStatus).toBe(200);

    const after = await onlyOrder();
    expect(after.status).toBe("PAID");
    expect(after.paidAt).not.toBeNull();
    expect(await availabilityOf("naga")).toBe("SOLD");
    expect(after.events.filter((e) => e.type === "STATUS")).toHaveLength(1);
    expect(after.events.filter((e) => e.type === "PAYMENT")).toHaveLength(1);
    expect(after.events.filter((e) => e.type === "EMAIL_SENT").map((e) => e.message)).toEqual([
      "Email terkirim: Pesanan dibuat",
      "Email terkirim: Pembayaran diterima",
      "Email terkirim: Pemberitahuan pesanan dibayar ke kamu",
    ]);
    expect(after.payments[0].providerStatus).toBe("settlement");
    expect(after.payments[0].lastPayloadJson).not.toMatch(/budi|6281234567890|Melati/i);
    expect(order.id).toBe(after.id);
  });

  it("jumlah yang tidak sama dengan total tidak membuat lunas", async () => {
    const { fields } = await placed();
    const cheap = { ...fields, gross_amount: "1000.00" };
    expect((await receivePaymentNotification(signed(cheap, "settlement"))).httpStatus).toBe(200);
    const after = await onlyOrder();
    expect(after.status).toBe("PENDING_PAYMENT");
    expect(after.events.some((e) => e.type === "NOTE" && /tidak sama/.test(e.message))).toBe(true);
  });

  it("kedaluwarsa dan batal → karya kembali Tersedia; ditolak (deny) tetap menunggu", async () => {
    const { token } = await placed(["naga"]);
    expect((await simulatePayment(token, "deny")).httpStatus).toBe(200);
    expect((await onlyOrder()).status).toBe("PENDING_PAYMENT");
    expect((await simulatePayment(token, "expire")).httpStatus).toBe(200);
    expect((await onlyOrder()).status).toBe("EXPIRED");
    expect(await availabilityOf("naga")).toBe("AVAILABLE");

    await resetDatabase();
    const second = await placed(["kucing"]);
    await simulatePayment(second.token, "cancel");
    const cancelled = await onlyOrder();
    expect(cancelled.status).toBe("CANCELLED");
    expect(await availabilityOf("kucing")).toBe("AVAILABLE");
    expect(cancelled.events.some((e) => e.message === "Email terkirim: Pesanan dibatalkan")).toBe(true);
  });

  it("kedaluwarsa saat dibaca (tanpa cron) dan lewat halaman status", async () => {
    const { order } = await placed();
    expect(await expireOverdueOrders(new Date())).toBe(0);
    expect(await expireOverdueOrders(new Date(order.expiresAt.getTime() + 1000))).toBe(1);
    expect((await onlyOrder()).status).toBe("EXPIRED");
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
    expect(await expireOverdueOrders(new Date(order.expiresAt.getTime() + 2000))).toBe(0);
  });

  it("pembayaran terlambat: diterima jika karya masih Tersedia; jika sudah dipesan orang lain → catatan refund", async () => {
    const { token, fields } = await placed();
    await simulatePayment(token, "expire");
    await receivePaymentNotification(signed(fields, "settlement"));
    expect((await onlyOrder()).status).toBe("PAID");
    expect(await availabilityOf("naga")).toBe("SOLD");

    await resetDatabase();
    const first = await placed(["naga"]);
    await simulatePayment(first.token, "expire");
    const other = await createOrder(buyer(["naga"], { email: "lain@contoh.id" }), { ip: "198.51.100.1" });
    expect(other.ok).toBe(true);
    await receivePaymentNotification(signed(first.fields, "settlement"));
    await receivePaymentNotification(signed(first.fields, "settlement"));
    const late = await db.order.findUniqueOrThrow({ where: { code: first.fields.order_id }, include: { events: true } });
    expect(late.status).toBe("EXPIRED");
    expect(late.events.filter((e) => e.message === LATE_PAYMENT_REFUND_NOTE)).toHaveLength(1);
    expect(await availabilityOf("naga")).toBe("RESERVED");
    const view = await getOrderStatusView(first.token);
    expect(view?.needsRefund).toBe(true);
  });
});

describe("mode sandbox (fetch tiruan, tanpa jaringan)", () => {
  type Call = { url: string; method: string; auth: string | null; body: unknown };

  function fakeMidtrans(statusBody: () => Record<string, unknown>) {
    const calls: Call[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        const headers = new Headers(init?.headers);
        calls.push({ url, method: init?.method ?? "GET", auth: headers.get("authorization"), body: init?.body ? JSON.parse(String(init.body)) : null });
        if (url.endsWith("/snap/v1/transactions")) {
          return Response.json({ token: "tok", redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/tok" }, { status: 201 });
        }
        if (url.endsWith("/status")) return Response.json(statusBody());
        return Response.json({ status_code: "200" });
      }),
    );
    return calls;
  }

  beforeEach(() => {
    process.env.PAYMENT_MOCK = "";
    process.env.MIDTRANS_SERVER_KEY = "SB-Mid-server-uji";
  });

  it("Snap: Basic auth Server Key, gross_amount = jumlah item + ongkir, expiry, finish URL; tanpa alamat", async () => {
    const calls = fakeMidtrans(() => ({}));
    await seedShop();
    await artwork("naga", { priceIdr: 1_500_000 });
    const result = await createOrder(buyer(["naga"]), { ip: IP });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.paymentUrl).toBe("https://app.sandbox.midtrans.com/snap/v4/redirection/tok");

    const snap = calls.find((c) => c.url === "https://app.sandbox.midtrans.com/snap/v1/transactions")!;
    expect(snap.method).toBe("POST");
    expect(snap.auth).toBe(`Basic ${Buffer.from("SB-Mid-server-uji:").toString("base64")}`);
    const body = snap.body as {
      transaction_details: { order_id: string; gross_amount: number };
      item_details: { price: number; quantity: number }[];
      expiry: { start_time: string; unit: string; duration: number };
      callbacks: { finish: string };
      customer_details: Record<string, unknown>;
    };
    expect(body.transaction_details.gross_amount).toBe(1_525_000);
    expect(body.item_details.reduce((sum, i) => sum + i.price * i.quantity, 0)).toBe(1_525_000);
    expect(body.expiry).toMatchObject({ unit: "minute", duration: 60 });
    expect(body.expiry.start_time).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} \+0700$/);
    expect(body.callbacks.finish).toMatch(/^https:\/\/galeri\.test\/pesanan\/[A-Za-z0-9_-]{22}$/);
    expect(Object.keys(body.customer_details).sort()).toEqual(["email", "first_name", "phone"]);
  });

  it("notifikasi dikonfirmasi ke Status API: status dari Status API yang dipakai, bukan isi notifikasi", async () => {
    let status: Record<string, unknown> = {};
    const calls = fakeMidtrans(() => status);
    const { order, fields } = await placed();
    status = { status_code: "201", transaction_status: "pending", order_id: order.code, gross_amount: `${order.totalIdr}.00` };
    const forged = signed(fields, "settlement", "SB-Mid-server-uji");
    expect((await receivePaymentNotification(forged)).httpStatus).toBe(200);
    expect((await onlyOrder()).status).toBe("PENDING_PAYMENT");
    expect(calls.some((c) => c.url === `https://api.sandbox.midtrans.com/v2/${order.code}/status` && c.method === "GET")).toBe(true);

    status = { ...status, status_code: "200", transaction_status: "settlement", fraud_status: "accept" };
    expect((await receivePaymentNotification(forged)).httpStatus).toBe(200);
    expect((await onlyOrder()).status).toBe("PAID");
  });

  it("sinkron dari halaman selesai: dibatasi per 10 detik; transaksi belum ada setelah batas bayar → kedaluwarsa", async () => {
    const calls = fakeMidtrans(() => ({ status_code: "404", status_message: "Transaction doesn't exist." }));
    const { order } = await placed();
    const t0 = new Date(order.createdAt.getTime() + 60_000);
    expect(await syncOrderPayment(order.id, { now: t0 })).toBe("updated");
    expect(await syncOrderPayment(order.id, { now: new Date(t0.getTime() + 5_000) })).toBe("throttled");
    expect(calls.filter((c) => c.url.endsWith("/status"))).toHaveLength(1);
    expect((await onlyOrder()).status).toBe("PENDING_PAYMENT");
    expect(await syncOrderPayment(order.id, { now: new Date(order.expiresAt.getTime() + 1_000) })).toBe("updated");
    expect((await onlyOrder()).status).toBe("EXPIRED");
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
  });

  it("sapuan kedaluwarsa: tidak menimpa cek yang sedang berjalan, menunggu FDS challenge, Status API maks. sekali per menit", async () => {
    let status: Record<string, unknown> = {};
    const calls = fakeMidtrans(() => status);
    const { order } = await placed();
    const pending = { status_code: "201", transaction_status: "pending", order_id: order.code, gross_amount: `${order.totalIdr}.00` };
    status = pending;
    const statusCalls = () => calls.filter((c) => c.url.endsWith("/status")).length;
    // Lewat batas bayar + tenggang 10 menit.
    const t = new Date(order.expiresAt.getTime() + 11 * 60_000);

    // Request lain (halaman status) baru saja mengecek: sapuan tidak mengedaluwarsakan tanpa cek sendiri.
    expect(await syncOrderPayment(order.id, { now: t })).toBe("updated");
    const before = statusCalls();
    expect(await expireOverdueOrders(new Date(t.getTime() + 1_000))).toBe(0);
    expect(statusCalls()).toBe(before);
    expect((await onlyOrder()).status).toBe("PENDING_PAYMENT");

    // Kartu ditahan FDS (capture + challenge): tetap menunggu notifikasi terima/tolak.
    status = { ...pending, status_code: "201", transaction_status: "capture", fraud_status: "challenge", payment_type: "credit_card" };
    expect(await expireOverdueOrders(new Date(t.getTime() + 61_000))).toBe(0);
    expect((await onlyOrder()).status).toBe("PENDING_PAYMENT");
    expect(await availabilityOf("naga")).toBe("RESERVED");

    // Cek berikutnya (> 1 menit) masih pending → kedaluwarsa, karya kembali Tersedia.
    status = pending;
    expect(await expireOverdueOrders(new Date(t.getTime() + 122_000))).toBe(1);
    expect((await onlyOrder()).status).toBe("EXPIRED");
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
  });

  it("Snap gagal → pesanan dibatalkan diam-diam dan karya kembali Tersedia", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error_messages: ["server error"] }, { status: 500 })));
    await seedShop();
    await artwork("naga");
    expect(await createOrder(buyer(["naga"]), { ip: IP })).toMatchObject({ ok: false, error: PAYMENT_CREATE_FAILED });
    const order = await onlyOrder();
    expect(order.status).toBe("CANCELLED");
    expect(order.events.some((e) => e.type === "EMAIL_SENT" && /dibatalkan/.test(e.message))).toBe(false);
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
  });
});

describe("aksi Studio setelah dibayar", () => {
  it("proses → kirim (resi wajib, email) → selesai → dana dikembalikan; transisi tidak sah ditolak", async () => {
    const { order, token } = await placed();
    expect(await advancePaidOrder(order.id, "PROCESSING")).toMatchObject({ ok: false });
    await simulatePayment(token, "settlement");
    expect(await cancelUnpaidOrder(order.id, { actor: "admin" })).toMatchObject({ ok: false });

    expect(await advancePaidOrder(order.id, "PROCESSING")).toMatchObject({ ok: true, changed: true, status: "PROCESSING" });
    expect(await advancePaidOrder(order.id, "SHIPPED")).toMatchObject({ ok: false });
    expect(await advancePaidOrder(order.id, "SHIPPED", { shipping: { courier: "JNE", trackingNumber: "JNE123" } })).toMatchObject({ ok: true, status: "SHIPPED" });
    expect(await advancePaidOrder(order.id, "COMPLETED")).toMatchObject({ ok: true, status: "COMPLETED" });
    expect(await advancePaidOrder(order.id, "COMPLETED")).toMatchObject({ ok: false });
    expect(await advancePaidOrder(order.id, "REFUNDED", { note: "Karya rusak saat pengiriman" })).toMatchObject({ ok: true, status: "REFUNDED" });

    const after = await onlyOrder();
    expect(after).toMatchObject({ courier: "JNE", trackingNumber: "JNE123" });
    expect(after.shippedAt && after.completedAt && after.refundedAt).toBeTruthy();
    expect(after.events.some((e) => e.message === "Email terkirim: Pesanan dikirim")).toBe(true);
    expect(after.events.some((e) => e.type === "NOTE" && e.actor === "admin")).toBe(true);
  });

  it("Studio membatalkan pesanan belum dibayar → karya Tersedia; email batal", async () => {
    const { order } = await placed();
    expect(await cancelUnpaidOrder(order.id, { actor: "admin", cancelAtProvider: true })).toMatchObject({ ok: true, changed: true });
    expect(await availabilityOf("naga")).toBe("AVAILABLE");
    expect((await onlyOrder()).events.some((e) => e.message === "Email terkirim: Pesanan dibatalkan")).toBe(true);
  });
});

describe("halaman status pesanan", () => {
  it("hanya lewat token; tanpa email, WhatsApp, atau alamat lengkap", async () => {
    const { token } = await placed();
    expect(await getOrderStatusView("x".repeat(22))).toBeNull();
    expect(await getOrderStatusView("pendek")).toBeNull();
    const view = await getOrderStatusView(token);
    expect(view).toMatchObject({ status: "PENDING_PAYMENT", recipient: { name: "Budi Santoso", city: "Bandung", province: "Jawa Barat" } });
    expect(view?.paymentUrl).toMatch(/bayar-uji$/);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/budi@contoh\.id|6281234567890|Melati|Coblong|40132/);
  });
});
