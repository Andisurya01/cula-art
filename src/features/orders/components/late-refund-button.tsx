"use client";

import { markLatePaymentRefundedAction } from "../actions";
import { RefundOrderDialog } from "./refund-order-dialog";
import { successToast, useOrderAction } from "./use-order-action";

/** Tombol di banner "Dana perlu dikembalikan": pembayaran terlambat yang sudah direfund di dashboard Midtrans. */
export function LateRefundButton({ orderId, code }: { orderId: string; code: string }) {
  const { pending, run } = useOrderAction();
  return (
    <RefundOrderDialog
      kind="late"
      code={code}
      disabled={pending}
      triggerVariant="outline"
      onConfirm={(note) =>
        run(
          () => markLatePaymentRefundedAction({ id: orderId, note }),
          (data) => successToast(data, "Pesanan ditandai dana dikembalikan"),
        )
      }
    />
  );
}
