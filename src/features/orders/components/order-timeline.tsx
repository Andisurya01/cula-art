import type { OrderStatus } from "@prisma/client";
import { ArrowRightLeft, CreditCard, MailCheck, MailWarning, ShoppingBag, StickyNote, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ORDER_EVENT_ACTOR_LABELS, type OrderEventActor, type OrderEventType } from "@/features/shop/events";
import { formatWib } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { OrderTimelineEvent } from "../queries";
import { retryableEmailEvents } from "../rules";
import { OrderNoteForm } from "./order-note-form";
import { RetryEmailButton } from "./retry-email-button";

const EVENT_ICONS: Record<OrderEventType, LucideIcon> = {
  CREATED: ShoppingBag,
  STATUS: ArrowRightLeft,
  PAYMENT: CreditCard,
  EMAIL_SENT: MailCheck,
  EMAIL_FAILED: MailWarning,
  NOTE: StickyNote,
};

function actorLabel(actor: string): string {
  return ORDER_EVENT_ACTOR_LABELS[actor as OrderEventActor] ?? actor;
}

/** Linimasa pesanan (lama → baru): status, pembayaran, email, catatan; plus form catatan admin. */
export function OrderTimeline({
  orderId,
  status,
  events,
}: {
  orderId: string;
  status: OrderStatus;
  events: readonly OrderTimelineEvent[];
}) {
  const retryable = retryableEmailEvents(events, status);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Linimasa</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada catatan.</p>
        ) : (
          <ol className="grid gap-4">
            {events.map((event) => {
              const Icon = EVENT_ICONS[event.type as OrderEventType] ?? StickyNote;
              const failed = event.type === "EMAIL_FAILED";
              const retryKind = retryable.get(event.id);
              return (
                <li key={event.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground",
                      failed && "bg-destructive/10 text-destructive",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <div className="grid min-w-0 gap-1">
                    <p className={cn("text-sm break-words whitespace-pre-line", failed && "text-destructive")}>
                      {event.message}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {actorLabel(event.actor)} · <time dateTime={event.createdAt.toISOString()}>{formatWib(event.createdAt, "d MMM yyyy, HH.mm")} WIB</time>
                    </p>
                    {retryKind && (
                      <div>
                        <RetryEmailButton orderId={orderId} kind={retryKind} />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <OrderNoteForm orderId={orderId} />
      </CardContent>
    </Card>
  );
}
