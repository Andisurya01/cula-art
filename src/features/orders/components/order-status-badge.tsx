import type { OrderStatus } from "@prisma/client";
import { HandCoins } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from "@/features/shop/status";

export function OrderStatusBadge({ status, size }: { status: OrderStatus; size?: "default" | "sm" }) {
  return (
    <Badge variant={ORDER_STATUS_TONE[status]} size={size}>
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}

/** Penanda pesanan tidak aktif yang dananya sudah masuk di Midtrans (perlu refund lewat dashboard). */
export function RefundAttentionBadge({ size }: { size?: "default" | "sm" }) {
  return (
    <Badge variant="destructive" size={size} title="Dana masuk setelah pesanan tidak aktif: kembalikan lewat dashboard Midtrans">
      <HandCoins aria-hidden />
      Perlu refund
    </Badge>
  );
}
