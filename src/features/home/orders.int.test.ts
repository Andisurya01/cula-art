// Integrasi ke database test: kartu "Pesanan perlu diproses" di Beranda (Fase 8) lewat getHomeOverview:
// kapan tampil, hitungan per kelompok, perlu refund, pesanan terbaru, dan kedaluwarsa sebelum menghitung.

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderStatus } from "@prisma/client";
import { db, resetDatabase } from "@/test/db";
import { wibToUtc } from "@/lib/date";
import { SETTING_ID, settingCreateData } from "@/features/settings/queries";
import { HOME_ORDERS_LIMIT } from "./derive";
import { getHomeOverview } from "./queries";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Kamis 5 Nov 2026, 12.00 WIB.
const NOW = wibToUtc("2026-11-05", "12:00");
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

let seq = 0;

async function order(
  status: OrderStatus,
  over: { createdAt?: Date; expiresAt?: Date; buyerName?: string; totalIdr?: number; payments?: { providerStatus: string; createdAt: Date }[] } = {},
) {
  seq++;
  const code = `GSK-261105-${String(seq).padStart(4, "0")}`;
  return db.order.create({
    data: {
      code,
      statusToken: `token-${seq}`.padEnd(22, "x"),
      status,
      buyerName: over.buyerName ?? `Pembeli ${seq}`,
      buyerEmail: `pembeli${seq}@contoh.id`,
      buyerPhone: "6281234567890",
      address: "Jl. Melati 5",
      province: "JB",
      city: "Bandung",
      district: "Coblong",
      postalCode: "40132",
      subtotalIdr: (over.totalIdr ?? 125_000) - 25_000,
      shippingIdr: 25_000,
      totalIdr: over.totalIdr ?? 125_000,
      shippingZone: "Jawa",
      createdAt: over.createdAt ?? minutesAgo(seq),
      expiresAt: over.expiresAt ?? new Date(NOW.getTime() + 60 * 60_000),
      payments: {
        create: (over.payments ?? []).map((payment, i) => ({
          provider: "MOCK",
          providerOrderId: `${code}-${i}`,
          grossAmountIdr: over.totalIdr ?? 125_000,
          providerStatus: payment.providerStatus,
          createdAt: payment.createdAt,
        })),
      },
    },
  });
}

async function setShop(enabled: boolean) {
  await db.setting.upsert({
    where: { id: SETTING_ID },
    update: { shopEnabled: enabled },
    create: { ...settingCreateData(), shopEnabled: enabled },
  });
}

beforeEach(async () => {
  await resetDatabase();
  seq = 0;
});

describe("getHomeOverview: kartu pesanan", () => {
  it("toko nonaktif dan belum ada pesanan: kartu tidak tampil", async () => {
    const { orders } = await getHomeOverview(NOW);
    expect(orders).toEqual({
      visible: false,
      shopEnabled: false,
      needsAction: 0,
      pendingPayment: 0,
      needsRefund: 0,
      latest: [],
    });
  });

  it("toko aktif tanpa pesanan: kartu tampil dengan angka 0", async () => {
    await setShop(true);
    const { orders } = await getHomeOverview(NOW);
    expect(orders).toMatchObject({ visible: true, shopEnabled: true, needsAction: 0, latest: [] });
  });

  it("toko nonaktif tapi ada pesanan: kartu tetap tampil", async () => {
    await order("COMPLETED");
    const { orders } = await getHomeOverview(NOW);
    expect(orders).toMatchObject({ visible: true, shopEnabled: false, needsAction: 0 });
  });

  it("hitungan per kelompok; terbaru = Dibayar/Diproses, urut paling baru, dengan kode, pembeli, total", async () => {
    await setShop(true);
    const oldPaid = await order("PAID", { createdAt: minutesAgo(300), buyerName: "Ani", totalIdr: 1_525_000 });
    const processing = await order("PROCESSING", { createdAt: minutesAgo(30), buyerName: "Budi" });
    await order("PENDING_PAYMENT", { createdAt: minutesAgo(10) });
    await order("SHIPPED", { createdAt: minutesAgo(5) });
    await order("COMPLETED", { createdAt: minutesAgo(1) });

    const { orders } = await getHomeOverview(NOW);

    expect(orders).toMatchObject({ visible: true, needsAction: 2, pendingPayment: 1, needsRefund: 0 });
    expect(orders.latest).toEqual([
      {
        id: processing.id,
        code: processing.code,
        buyerName: "Budi",
        totalIdr: 125_000,
        status: "PROCESSING",
        createdAt: processing.createdAt,
      },
      {
        id: oldPaid.id,
        code: oldPaid.code,
        buyerName: "Ani",
        totalIdr: 1_525_000,
        status: "PAID",
        createdAt: oldPaid.createdAt,
      },
    ]);
  });

  it(`pesanan terbaru dibatasi ${HOME_ORDERS_LIMIT}; jumlahnya tetap semua`, async () => {
    for (let i = 0; i < HOME_ORDERS_LIMIT + 2; i++) await order("PAID");
    const { orders } = await getHomeOverview(NOW);
    expect(orders.needsAction).toBe(HOME_ORDERS_LIMIT + 2);
    expect(orders.latest).toHaveLength(HOME_ORDERS_LIMIT);
  });

  it("perlu refund: batal/kedaluwarsa dengan pembayaran TERAKHIR lunas", async () => {
    await order("CANCELLED", { payments: [{ providerStatus: "settlement", createdAt: minutesAgo(20) }] });
    await order("EXPIRED", { payments: [{ providerStatus: "capture", createdAt: minutesAgo(20) }] });
    // Pembayaran lama lunas, tetapi yang terakhir kedaluwarsa: tidak dihitung.
    await order("EXPIRED", {
      payments: [
        { providerStatus: "settlement", createdAt: minutesAgo(50) },
        { providerStatus: "expire", createdAt: minutesAgo(10) },
      ],
    });
    // Sudah ditandai dikembalikan, atau batal tanpa bayar: tidak dihitung.
    await order("REFUNDED", { payments: [{ providerStatus: "settlement", createdAt: minutesAgo(20) }] });
    await order("CANCELLED", { payments: [{ providerStatus: "cancel", createdAt: minutesAgo(20) }] });

    const { orders } = await getHomeOverview(NOW);

    expect(orders.needsRefund).toBe(2);
    expect(orders.visible).toBe(true);
  });

  it("pesanan lewat batas bayar dikedaluwarsakan dulu, baru dihitung", async () => {
    await setShop(true);
    // Tanpa konfigurasi pembayaran: tenggang 10 menit setelah batas bayar.
    const overdue = await order("PENDING_PAYMENT", { createdAt: minutesAgo(90), expiresAt: minutesAgo(30) });
    const stillOpen = await order("PENDING_PAYMENT", { createdAt: minutesAgo(5), expiresAt: minutesAgo(-55) });

    const { orders } = await getHomeOverview(NOW);

    expect(orders.pendingPayment).toBe(1);
    expect((await db.order.findUniqueOrThrow({ where: { id: overdue.id } })).status).toBe("EXPIRED");
    expect((await db.order.findUniqueOrThrow({ where: { id: stillOpen.id } })).status).toBe("PENDING_PAYMENT");
  });
});
