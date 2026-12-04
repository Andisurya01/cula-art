// Filter daftar Pesanan Studio di URL (fungsi murni, aman di client dan server):
// ?status=perlu-diproses&q=GSK-2611&dari=2026-11-01&sampai=2026-11-30&halaman=2
// `status=perlu-diproses` (PAID + PROCESSING) dipakai tautan kartu Beranda: jangan diganti namanya.

import type { OrderStatus } from "@prisma/client";
import { isValidWibDateString } from "@/lib/date";
import { routes } from "@/lib/routes";
import { NEEDS_ACTION_STATUSES } from "@/features/shop/status";

export const ORDERS_PER_PAGE = 20;
export const ORDER_SEARCH_MAX = 100;

/** Nilai `?status=`. `semua` = default (tidak ditulis di URL). */
export const ORDER_STATUS_FILTERS = [
  "semua",
  "perlu-diproses",
  "menunggu-bayar",
  "dikirim",
  "selesai",
  "batal-kedaluwarsa",
  "dana-dikembalikan",
  "perlu-refund",
] as const;
export type OrderStatusFilter = (typeof ORDER_STATUS_FILTERS)[number];

export const ORDER_STATUS_FILTER_LABELS: Record<OrderStatusFilter, string> = {
  semua: "Semua",
  "perlu-diproses": "Perlu diproses",
  "menunggu-bayar": "Menunggu bayar",
  dikirim: "Dikirim",
  selesai: "Selesai",
  "batal-kedaluwarsa": "Batal/kedaluwarsa",
  "dana-dikembalikan": "Dana dikembalikan",
  "perlu-refund": "Perlu refund",
};

/**
 * Status pesanan per filter. `perlu-refund` = dibatalkan/kedaluwarsa tetapi dana sudah masuk di
 * Midtrans (syarat pembayaran ditambahkan query). `semua` → null (tanpa syarat status).
 */
export function statusesForFilter(filter: OrderStatusFilter): readonly OrderStatus[] | null {
  switch (filter) {
    case "perlu-diproses":
      return NEEDS_ACTION_STATUSES;
    case "menunggu-bayar":
      return ["PENDING_PAYMENT"];
    case "dikirim":
      return ["SHIPPED"];
    case "selesai":
      return ["COMPLETED"];
    case "batal-kedaluwarsa":
    case "perlu-refund":
      return ["CANCELLED", "EXPIRED"];
    case "dana-dikembalikan":
      return ["REFUNDED"];
    case "semua":
      return null;
  }
}

export type OrderListFilters = {
  status: OrderStatusFilter;
  /** Kode pesanan atau nama pembeli (sebagian, tanpa beda huruf besar/kecil). */
  q: string;
  /** `yyyy-MM-dd` WIB, inklusif (tanggal pesanan dibuat). */
  from: string | null;
  /** `yyyy-MM-dd` WIB, inklusif. */
  to: string | null;
};

export const EMPTY_ORDER_FILTERS: OrderListFilters = { status: "semua", q: "", from: null, to: null };

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseDate(value: string | undefined): string | null {
  const text = value?.trim();
  return text && isValidWibDateString(text) ? text : null;
}

/** Search params → filter. Nilai tidak valid diabaikan; rentang terbalik: `sampai` diabaikan. */
export function parseOrderFilters(params: SearchParams): OrderListFilters {
  const status = first(params.status);
  const from = parseDate(first(params.dari));
  const to = parseDate(first(params.sampai));
  return {
    status: ORDER_STATUS_FILTERS.find((s) => s === status) ?? "semua",
    q: (first(params.q) ?? "").replace(/\s+/g, " ").trim().slice(0, ORDER_SEARCH_MAX),
    from,
    to: from && to && to < from ? null : to,
  };
}

/** `halaman` → nomor halaman ≥ 1. Batas atas dijaga query (dikembalikan ke halaman terakhir). */
export function parseOrderPage(params: SearchParams): number {
  const raw = first(params.halaman)?.trim();
  if (!raw || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.max(1, Number(raw));
}

export function hasActiveOrderFilter(filters: OrderListFilters): boolean {
  return filters.status !== "semua" || filters.q !== "" || filters.from !== null || filters.to !== null;
}

/** URL daftar pesanan; nilai default (semua, kosong, halaman 1) tidak ditulis supaya URL tetap pendek. */
export function orderListHref(filters: Partial<OrderListFilters>, page = 1): string {
  const search = new URLSearchParams();
  if (filters.status && filters.status !== "semua") search.set("status", filters.status);
  if (filters.q) search.set("q", filters.q);
  if (filters.from) search.set("dari", filters.from);
  if (filters.to) search.set("sampai", filters.to);
  if (page > 1) search.set("halaman", String(page));
  const query = search.toString();
  return query ? `${routes.studio.orders}?${query}` : routes.studio.orders;
}

/** Isi form cari (GET) → URL rapi lewat parser yang sama dengan server. */
export function orderListHrefFromForm(entries: Iterable<[string, FormDataEntryValue]>): string {
  const params: Record<string, string> = {};
  for (const [key, value] of entries) if (typeof value === "string") params[key] = value;
  return orderListHref(parseOrderFilters(params));
}
