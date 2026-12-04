import { Check, X } from "lucide-react";
import { formatWib } from "@/lib/date";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import type { OrderStep } from "./order-steps";

const copy = shopCopy.order;

/** Tanggal langkah dalam WIB, mis. "2 Des 2026, 14.05 WIB". */
export function formatOrderDate(date: Date): string {
  return formatWib(date, "d MMM yyyy, HH.mm 'WIB'");
}

/**
 * Langkah status ringkas (S7): daftar berurutan dengan penanda selesai/sekarang/belum dan tanggal WIB.
 * Vertikal di HP, mendatar di layar lebar. Tahap sekarang = `aria-current="step"`; keadaan tiap
 * langkah juga dibacakan (tidak hanya lewat warna/ikon).
 */
export function OrderStepsList({ steps }: { steps: OrderStep[] }) {
  return (
    <ol className="grid gap-0 md:auto-cols-fr md:grid-flow-col md:gap-3">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const reached = step.state !== "upcoming";
        return (
          <li
            key={step.key}
            aria-current={step.state === "current" ? "step" : undefined}
            className="relative grid grid-cols-[auto_1fr] gap-x-3 pb-5 last:pb-0 md:grid-cols-1 md:gap-y-3 md:pb-0"
          >
            {/* Garis penghubung ke langkah berikutnya (vertikal di HP, mendatar di desktop). */}
            {!last && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-8 bottom-0 left-3.5 w-px md:top-3.5 md:-right-3 md:bottom-auto md:left-9 md:h-px md:w-auto",
                  steps[i + 1].state !== "upcoming" ? "bg-foreground" : "bg-border",
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "relative flex size-7 items-center justify-center rounded-full ring-1",
                step.state === "complete" && "bg-foreground text-background ring-foreground",
                step.state === "current" &&
                  (step.ended ? "bg-muted text-foreground ring-border" : "bg-primary text-primary-foreground ring-primary"),
                step.state === "upcoming" && "bg-card text-muted-foreground ring-border",
              )}
            >
              {step.ended ? (
                <X className="size-3.5" />
              ) : step.state === "complete" || (step.state === "current" && step.key === "completed") ? (
                <Check className="size-3.5" />
              ) : step.state === "current" ? (
                <span className="size-2 rounded-full bg-current" />
              ) : null}
            </span>
            <div className="grid min-w-0 content-start gap-0.5 pt-0.5 md:pt-0">
              <p className={cn("text-body-sm font-medium", !reached && "text-muted-foreground")}>
                {copy.steps[step.key]}
                <span className="sr-only">
                  {` (${step.state === "complete" ? copy.stepDone : step.state === "current" ? copy.stepCurrent : copy.stepUpcoming})`}
                </span>
              </p>
              {step.at && (
                <p className="text-caption text-muted-foreground">
                  <time dateTime={step.at.toISOString()}>{formatOrderDate(step.at)}</time>
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
