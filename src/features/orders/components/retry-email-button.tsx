"use client";

import { RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ORDER_EMAIL_LABELS, type OrderEmailKind } from "@/features/shop/events";
import { resendOrderEmail } from "../actions";
import { useOrderAction } from "./use-order-action";

/** "Kirim ulang" pada entri linimasa "Email gagal" (jenis email yang sama). */
export function RetryEmailButton({ orderId, kind }: { orderId: string; kind: OrderEmailKind }) {
  const { pending, run } = useOrderAction();
  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      disabled={pending}
      onClick={() =>
        run(
          () => resendOrderEmail({ id: orderId, kind }),
          () => toast.success(`Email "${ORDER_EMAIL_LABELS[kind]}" terkirim`),
        )
      }
    >
      <RotateCw />
      {pending ? "Mengirim…" : "Kirim ulang"}
    </Button>
  );
}
