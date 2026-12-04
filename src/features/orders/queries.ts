import "server-only";
// Data menu Pesanan Studio. Halaman yang memanggil ini sudah dijaga requireAdmin(). Data pembeli
// (email, WhatsApp, alamat) hanya dipilih di detail, hanya field yang ditampilkan, dan tidak pernah di-log.
// Kedaluwarsa saat dibaca (S4, tanpa cron): setiap pembacaan menutup dulu pesanan yang lewat batas bayar.

import type { OrderStatus, Prisma } from "@prisma/client";
import { paymentConfigStatus, type PaymentMode } from "@/features/shop/config";
import { expireOverdueOrders } from "@/features/shop/payments";
import { provinceName } from "@/features/shop/provinces";
import { needsRefundAttention } from "@/features/shop/rules";
import { NEEDS_ACTION_STATUSES } from "@/features/shop/status";
import { addWibDays, wibToUtc } from "@/lib/date";
import { db } from "@/lib/db";
import { routes } from "@/lib/routes";
import { ORDERS_PER_PAGE, statusesForFilter, type OrderListFilters } from "./filters";

/** Status Midtrans "dana sudah masuk" (sama dengan `needsRefundAttention`). */
const FUNDS_RECEIVED_PROVIDER_STATUSES = ["settlement", "capture"];

/**
 * "Perlu refund" sebagai syarat query: dibatalkan/kedaluwarsa, tetapi pembayarannya lunas di Midtrans.
 * Satu pesanan hanya punya satu pembayaran (order_id = kode pesanan), jadi `some` = pembayaran terakhir.
 */
const REFUND_ATTENTION_WHERE: Prisma.OrderWhereInput = {
  status: { in: ["CANCELLED", "EXPIRED"] },
  payments: { some: { providerStatus: { in: FUNDS_RECEIVED_PROVIDER_STATUSES } } },
};

function listWhere(filters: OrderListFilters): Prisma.OrderWhereInput {
  const and: Prisma.OrderWhereInput[] = [];
  const statuses = statusesForFilter(filters.status);
  if (statuses) and.push({ status: { in: [...statuses] } });
  if (filters.status === "perlu-refund") and.push(REFUND_ATTENTION_WHERE);
  if (filters.q) {
    and.push({
      OR: [
        { code: { contains: filters.q, mode: "insensitive" } },
        { buyerName: { contains: filters.q, mode: "insensitive" } },
      ],
    });
  }
  if (filters.from || filters.to) {
    and.push({
      createdAt: {
        ...(filters.from ? { gte: wibToUtc(filters.from) } : {}),
        ...(filters.to ? { lt: addWibDays(wibToUtc(filters.to), 1) } : {}),
      },
    });
  }
  return and.length > 0 ? { AND: and } : {};
}

export type OrderListRow = {
  id: string;
  code: string;
  createdAt: Date;
  buyerName: string;
  status: OrderStatus;
  totalIdr: number;
  itemCount: number;
  /** Dana masuk setelah pesanan tidak aktif: refund lewat dashboard Midtrans. */
  needsRefund: boolean;
};

export type OrderList = {
  orders: OrderListRow[];
  /** Jumlah pesanan yang cocok dengan filter. */
  total: number;
  page: number;
  pageCount: number;
  /** Ada pesanan sama sekali (untuk membedakan "belum ada pesanan" dan "filter kosong"). */
  hasAnyOrder: boolean;
  /** Badge "perlu diproses" (Dibayar + Diproses), tanpa filter. */
  needsActionCount: number;
  /** Pesanan yang dananya perlu dikembalikan, tanpa filter. */
  refundAttentionCount: number;
};

/** Daftar pesanan (terbaru dulu) dengan filter + paging. Halaman di luar batas → halaman terakhir. */
export async function getOrderList(filters: OrderListFilters, page: number, now = new Date()): Promise<OrderList> {
  await expireOverdueOrders(now);
  const where = listWhere(filters);
  const [total, needsActionCount, refundAttentionCount] = await Promise.all([
    db.order.count({ where }),
    db.order.count({ where: { status: { in: [...NEEDS_ACTION_STATUSES] } } }),
    db.order.count({ where: REFUND_ATTENTION_WHERE }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
  const current = Math.min(Math.max(1, page), pageCount);

  const rows =
    total === 0
      ? []
      : await db.order.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (current - 1) * ORDERS_PER_PAGE,
          take: ORDERS_PER_PAGE,
          select: {
            id: true,
            code: true,
            createdAt: true,
            buyerName: true,
            status: true,
            totalIdr: true,
            _count: { select: { items: true } },
            payments: { orderBy: { createdAt: "desc" }, take: 1, select: { providerStatus: true } },
          },
        });
  const hasAnyOrder = total > 0 || (await db.order.findFirst({ select: { id: true } })) !== null;

  return {
    orders: rows.map((row) => ({
      id: row.id,
      code: row.code,
      createdAt: row.createdAt,
      buyerName: row.buyerName,
      status: row.status,
      totalIdr: row.totalIdr,
      itemCount: row._count.items,
      needsRefund: needsRefundAttention(row.status, row.payments[0]?.providerStatus ?? null),
    })),
    total,
    page: current,
    pageCount,
    hasAnyOrder,
    needsActionCount,
    refundAttentionCount,
  };
}

/** Kode pesanan untuk judul tab (tanpa data pembeli). */
export async function getOrderCode(id: string): Promise<string | null> {
  if (!id || id.length > 64) return null;
  const row = await db.order.findUnique({ where: { id }, select: { code: true } });
  return row?.code ?? null;
}

/** Detail pesanan untuk Studio; null jika tidak ada. Kedaluwarsa dicek dulu (status selalu terbaru). */
export async function getOrderDetail(id: string, now = new Date()) {
  if (!id || id.length > 64) return null;
  await expireOverdueOrders(now);
  const order = await db.order.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      status: true,
      createdAt: true,
      expiresAt: true,
      paidAt: true,
      shippedAt: true,
      completedAt: true,
      cancelledAt: true,
      refundedAt: true,
      buyerName: true,
      buyerEmail: true,
      buyerPhone: true,
      address: true,
      province: true,
      city: true,
      district: true,
      postalCode: true,
      note: true,
      subtotalIdr: true,
      shippingIdr: true,
      totalIdr: true,
      shippingZone: true,
      courier: true,
      trackingNumber: true,
      items: {
        orderBy: { createdAt: "asc" },
        select: { id: true, artworkId: true, title: true, priceIdr: true, imageKey: true },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { provider: true, providerStatus: true, paymentType: true, transactionId: true, lastCheckedAt: true },
      },
      events: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true, type: true, message: true, actor: true, createdAt: true },
      },
    },
  });
  if (!order) return null;

  const { payments, items, ...rest } = order;
  const payment = payments[0] ?? null;
  const paymentMode: PaymentMode | null = paymentConfigStatus().mode;
  return {
    ...rest,
    provinceName: provinceName(order.province),
    items: items.map((item) => ({
      id: item.id,
      /** Masih ada di Studio (dihapus → null, snapshot tetap). */
      artworkId: item.artworkId,
      title: item.title,
      priceIdr: item.priceIdr,
      imageSrc: item.imageKey ? routes.media(item.imageKey) : null,
    })),
    payment,
    paymentMode,
    needsRefund: needsRefundAttention(order.status, payment?.providerStatus ?? null),
    /** Masih menunggu pembayaran, tetapi batas bayar sudah lewat (menunggu tenggang/konfirmasi Midtrans). */
    pastDeadline: order.status === "PENDING_PAYMENT" && now.getTime() >= order.expiresAt.getTime(),
  };
}
export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;
export type OrderTimelineEvent = OrderDetail["events"][number];
export type OrderDetailItem = OrderDetail["items"][number];
