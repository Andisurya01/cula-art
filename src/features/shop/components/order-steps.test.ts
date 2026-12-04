import { describe, expect, it } from "vitest";
import type { OrderStatus } from "@prisma/client";
import { orderSteps, type OrderStepsInput } from "./order-steps";

const created = new Date("2026-12-01T03:00:00Z");
const expires = new Date("2026-12-01T04:00:00Z");
const paid = new Date("2026-12-01T03:20:00Z");
const shipped = new Date("2026-12-02T05:00:00Z");
const completed = new Date("2026-12-05T05:00:00Z");
const cancelled = new Date("2026-12-01T03:30:00Z");

function order(status: OrderStatus, overrides: Partial<OrderStepsInput> = {}): OrderStepsInput {
  return {
    status,
    createdAt: created,
    expiresAt: expires,
    paidAt: null,
    shippedAt: null,
    completedAt: null,
    cancelledAt: null,
    ...overrides,
  };
}

const summary = (input: OrderStepsInput) => orderSteps(input).map((s) => `${s.key}:${s.state}`);

describe("orderSteps", () => {
  it("menunggu pembayaran: dibuat = tahap sekarang, sisanya belum", () => {
    const steps = orderSteps(order("PENDING_PAYMENT"));
    expect(steps.map((s) => `${s.key}:${s.state}`)).toEqual([
      "created:current",
      "paid:upcoming",
      "processing:upcoming",
      "shipped:upcoming",
      "completed:upcoming",
    ]);
    expect(steps[0].at).toBe(created);
    expect(steps.slice(1).every((s) => s.at === null && !s.ended)).toBe(true);
  });

  it("dibayar: tanggal bayar tampil, tahap berikutnya belum punya tanggal", () => {
    const steps = orderSteps(order("PAID", { paidAt: paid }));
    expect(steps.map((s) => s.state)).toEqual(["complete", "current", "upcoming", "upcoming", "upcoming"]);
    expect(steps[1].at).toBe(paid);
  });

  it("diproses: tahap diproses tanpa tanggal publik", () => {
    const steps = orderSteps(order("PROCESSING", { paidAt: paid }));
    expect(steps[2]).toEqual({ key: "processing", state: "current", at: null, ended: false });
  });

  it("dikirim langsung dari dibayar: diproses ikut terlewati", () => {
    expect(summary(order("SHIPPED", { paidAt: paid, shippedAt: shipped }))).toEqual([
      "created:complete",
      "paid:complete",
      "processing:complete",
      "shipped:current",
      "completed:upcoming",
    ]);
  });

  it("selesai: semua tahap lewat, selesai = tahap sekarang", () => {
    const steps = orderSteps(order("COMPLETED", { paidAt: paid, shippedAt: shipped, completedAt: completed }));
    expect(steps.map((s) => s.state)).toEqual(["complete", "complete", "complete", "complete", "current"]);
    expect(steps[4].at).toBe(completed);
  });

  it("kedaluwarsa: dibuat → kedaluwarsa (tanggal = batas bayar)", () => {
    const steps = orderSteps(order("EXPIRED"));
    expect(steps.map((s) => `${s.key}:${s.state}`)).toEqual(["created:complete", "expired:current"]);
    expect(steps[1]).toMatchObject({ at: expires, ended: true });
  });

  it("dibatalkan: dibuat → dibatalkan", () => {
    const steps = orderSteps(order("CANCELLED", { cancelledAt: cancelled }));
    expect(steps.map((s) => `${s.key}:${s.state}`)).toEqual(["created:complete", "cancelled:current"]);
    expect(steps[1]).toMatchObject({ at: cancelled, ended: true });
  });

  it("dana dikembalikan: hanya tahap yang tercatat, lalu penutup", () => {
    expect(summary(order("REFUNDED", { paidAt: paid }))).toEqual(["created:complete", "paid:complete", "refunded:current"]);
    expect(summary(order("REFUNDED", { paidAt: paid, shippedAt: shipped, completedAt: completed }))).toEqual([
      "created:complete",
      "paid:complete",
      "shipped:complete",
      "completed:complete",
      "refunded:current",
    ]);
    expect(orderSteps(order("REFUNDED", { paidAt: paid })).at(-1)).toMatchObject({ ended: true, at: null });
  });

  it("tepat satu tahap sekarang di setiap status", () => {
    const statuses: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "COMPLETED", "EXPIRED", "CANCELLED", "REFUNDED"];
    for (const status of statuses) {
      expect(orderSteps(order(status)).filter((s) => s.state === "current")).toHaveLength(1);
    }
  });
});
