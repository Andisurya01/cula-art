"use client";

import type { OrderStatus } from "@prisma/client";
import { Ban, CircleCheck, MailCheck, PackageOpen, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ORDER_EMAIL_LABELS } from "@/features/shop/events";
import {
  cancelOrder,
  checkOrderPayment,
  completeOrder,
  markOrderRefunded,
  processOrder,
  resendOrderEmail,
} from "../actions";
import { checkPaymentMessage, type OrderActionAvailability } from "../rules";
import { RefundOrderDialog } from "./refund-order-dialog";
import { ShipOrderDialog } from "./ship-order-dialog";
import { successToast, useOrderAction } from "./use-order-action";


/**
 * Tombol aksi detail pesanan (S12). Hanya transisi yang sah yang tampil (`orderActionsFor`); server
 * memeriksanya lagi. Langkah berikutnya jadi tombol utama.
 */
export function OrderActions({
  orderId,
  code,
  status,
  actions,
}: {
  orderId: string;
  code: string;
  status: OrderStatus;
  actions: OrderActionAvailability;
}) {
  const action = useOrderAction();
  const { pending, run } = action;
  const shipIsNext = status === "PROCESSING";

  return (
    <div className="grid gap-2">
      {actions.process && (
        <Button
          type="button"
          disabled={pending}
          onClick={() => run(() => processOrder({ id: orderId }), (data) => successToast(data, "Pesanan diproses"))}
        >
          <PackageOpen />
          Proses
        </Button>
      )}
      {actions.ship && <ShipOrderDialog orderId={orderId} code={code} primary={shipIsNext} action={action} />}
      {actions.complete && (
        <Button
          type="button"
          disabled={pending}
          onClick={() => run(() => completeOrder({ id: orderId }), (data) => successToast(data, "Pesanan selesai"))}
        >
          <CircleCheck />
          Selesai
        </Button>
      )}
      {actions.checkPayment && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            run(
              () => checkOrderPayment({ id: orderId }),
              (data) => {
                const message = checkPaymentMessage(data);
                if (message.tone === "success") toast.success(message.text);
                else toast.info(message.text);
              },
            )
          }
        >
          <RefreshCw />
          Cek status pembayaran
        </Button>
      )}
      {actions.resendEmail && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          title={`Email: ${ORDER_EMAIL_LABELS[actions.resendEmail]}`}
          onClick={() =>
            run(
              () => resendOrderEmail({ id: orderId }),
              (data) => toast.success(`Email "${ORDER_EMAIL_LABELS[data.kind]}" terkirim`),
            )
          }
        >
          <MailCheck />
          Kirim ulang email
        </Button>
      )}
      {actions.resendEmail && (
        <p className="-mt-1 text-center text-xs text-muted-foreground">
          Email ke pembeli: {ORDER_EMAIL_LABELS[actions.resendEmail]}
        </p>
      )}
      {actions.cancel && (
        <CancelOrderButton
          code={code}
          disabled={pending}
          onConfirm={() => run(() => cancelOrder({ id: orderId }), (data) => successToast(data, "Pesanan dibatalkan"))}
        />
      )}
      {actions.refund && (
        <RefundOrderDialog
          kind="paid"
          code={code}
          disabled={pending}
          onConfirm={(note) =>
            run(
              () => markOrderRefunded({ id: orderId, note }),
              (data) => successToast(data, "Pesanan ditandai dana dikembalikan"),
            )
          }
        />
      )}
    </div>
  );
}

function CancelOrderButton({ code, disabled, onConfirm }: { code: string; disabled: boolean; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" disabled={disabled}>
          <Ban />
          Batalkan
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Batalkan pesanan {code}?</AlertDialogTitle>
          <AlertDialogDescription>
            Karya kembali Tersedia di Galeri, halaman bayar Midtrans ikut dibatalkan, dan pembeli menerima email
            &quot;Pesanan dibatalkan&quot;. Pesanan yang dibatalkan tidak bisa diaktifkan lagi.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Jangan batalkan</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Batalkan pesanan
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

