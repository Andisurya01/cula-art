import type { OrderStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { emailEventMessage } from "@/features/shop/events";
import { ORDER_STATUSES } from "@/features/shop/status";
import {
  checkPaymentMessage,
  hasAnyOrderAction,
  orderActionsFor,
  resendableEmailKinds,
  resendEmailKind,
  retryableEmailEvents,
} from "./rules";

describe("resendEmailKind", () => {
  it("jenis email sesuai status", () => {
    const expected: Record<OrderStatus, string | null> = {
      PENDING_PAYMENT: "created",
      PAID: "paid",
      PROCESSING: "paid",
      SHIPPED: "shipped",
      COMPLETED: "shipped",
      CANCELLED: "cancelled",
      EXPIRED: "expired",
      REFUNDED: null,
    };
    for (const status of ORDER_STATUSES) expect(resendEmailKind(status), status).toBe(expected[status]);
  });

  it("pemberitahuan pemilik hanya setelah dibayar dan belum dikembalikan", () => {
    expect(resendableEmailKinds("PAID")).toEqual(["paid", "owner_paid"]);
    expect(resendableEmailKinds("COMPLETED")).toEqual(["shipped", "owner_paid"]);
    expect(resendableEmailKinds("PENDING_PAYMENT")).toEqual(["created"]);
    expect(resendableEmailKinds("REFUNDED")).toEqual([]);
  });
});

describe("orderActionsFor", () => {
  it("menunggu bayar: batalkan + cek pembayaran + email, tanpa aksi setelah bayar", () => {
    expect(orderActionsFor("PENDING_PAYMENT")).toEqual({
      process: false,
      ship: false,
      complete: false,
      cancel: true,
      refund: false,
      resendEmail: "created",
      checkPayment: true,
    });
  });

  it("dibayar: proses atau langsung kirim, refund boleh, tidak bisa dibatalkan", () => {
    expect(orderActionsFor("PAID")).toMatchObject({ process: true, ship: true, complete: false, cancel: false, refund: true, checkPayment: false });
    expect(orderActionsFor("PROCESSING")).toMatchObject({ process: false, ship: true, complete: false, refund: true });
    expect(orderActionsFor("SHIPPED")).toMatchObject({ ship: false, complete: true, refund: true });
    expect(orderActionsFor("COMPLETED")).toMatchObject({ complete: false, refund: true, resendEmail: "shipped" });
  });

  it("status akhir: tanpa transisi; dana dikembalikan tanpa aksi sama sekali", () => {
    for (const status of ["CANCELLED", "EXPIRED"] as const) {
      expect(orderActionsFor(status)).toMatchObject({ process: false, ship: false, complete: false, cancel: false, refund: false, checkPayment: false });
    }
    expect(hasAnyOrderAction(orderActionsFor("REFUNDED"))).toBe(false);
    expect(hasAnyOrderAction(orderActionsFor("EXPIRED"))).toBe(true); // kirim ulang email kedaluwarsa
  });
});

describe("checkPaymentMessage", () => {
  it("throttled → coba lagi beberapa detik lagi", () => {
    expect(checkPaymentMessage({ result: "throttled", before: "PENDING_PAYMENT", status: "PENDING_PAYMENT" })).toEqual({
      tone: "info",
      text: expect.stringContaining("Coba lagi beberapa detik lagi"),
    });
  });

  it("updated: berubah → sukses dengan status baru; tetap → info", () => {
    expect(checkPaymentMessage({ result: "updated", before: "PENDING_PAYMENT", status: "PAID" })).toEqual({
      tone: "success",
      text: "Status pesanan diperbarui: Dibayar.",
    });
    expect(checkPaymentMessage({ result: "updated", before: "PENDING_PAYMENT", status: "PENDING_PAYMENT" }).tone).toBe("info");
    expect(checkPaymentMessage({ result: "not_pending", before: "PAID", status: "PAID" }).text).toContain("Dibayar");
  });
});

describe("retryableEmailEvents", () => {
  const sent = (id: string, kind: Parameters<typeof emailEventMessage>[0]) => ({ id, type: "EMAIL_SENT", message: emailEventMessage(kind, true) });
  const failed = (id: string, kind: Parameters<typeof emailEventMessage>[0]) => ({
    id,
    type: "EMAIL_FAILED",
    message: emailEventMessage(kind, false, "SMTP_HOST belum diisi"),
  });

  it("hanya kegagalan terakhir per jenis yang belum disusul email terkirim", () => {
    const events = [
      { id: "a", type: "CREATED", message: "Pesanan dibuat dari checkout" },
      failed("b", "created"),
      sent("c", "created"),
      failed("d", "paid"),
      failed("e", "paid"),
      failed("f", "owner_paid"),
    ];
    expect([...retryableEmailEvents(events, "PAID")]).toEqual([
      ["e", "paid"],
      ["f", "owner_paid"],
    ]);
  });

  it("jenis yang tidak cocok lagi dengan status tidak bisa dikirim ulang", () => {
    const events = [failed("a", "created"), failed("b", "paid")];
    expect([...retryableEmailEvents(events, "SHIPPED")]).toEqual([]);
    expect([...retryableEmailEvents(events, "PENDING_PAYMENT")]).toEqual([["a", "created"]]);
  });
});
