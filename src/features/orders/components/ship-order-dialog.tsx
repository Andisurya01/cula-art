"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { shipOrder } from "../actions";
import { ORDER_LIMITS, shipOrderFormSchema, type ShipOrderFormOutput, type ShipOrderFormValues } from "../schema";
import type { useOrderAction } from "./use-order-action";

/** Saran kurir (bisa diketik bebas). */
const COURIERS = ["JNE", "J&T Express", "SiCepat", "POS Indonesia", "AnterAja", "TIKI", "Lion Parcel", "Wahana", "Paxel", "GoSend", "GrabExpress"];

/** "Kirim": kurir + nomor resi wajib, lalu pembeli menerima email "Pesanan dikirim". */
export function ShipOrderDialog({
  orderId,
  code,
  primary,
  action,
}: {
  orderId: string;
  code: string;
  /** Tombol utama (langkah berikutnya) atau sekunder. */
  primary: boolean;
  action: ReturnType<typeof useOrderAction>;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<ShipOrderFormValues, unknown, ShipOrderFormOutput>({
    resolver: zodResolver(shipOrderFormSchema),
    defaultValues: { courier: "", trackingNumber: "" },
  });
  const errors = form.formState.errors;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) form.reset({ courier: "", trackingNumber: "" });
  }

  const onSubmit = form.handleSubmit((values) => {
    action.run(
      () => shipOrder({ id: orderId, ...values }),
      () => {
        toast.success("Pesanan ditandai dikirim. Email ke pembeli sedang dikirim.");
        setOpen(false);
      },
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant={primary ? "default" : "outline"} disabled={action.pending}>
          <Truck />
          Kirim
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Kirim pesanan {code}</DialogTitle>
            <DialogDescription>
              Isi kurir dan nomor resi. Pembeli menerima email &quot;Pesanan dikirim&quot; berisi keduanya, dan resi
              tampil di halaman status pesanannya.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="ship-courier">Kurir</Label>
            <Input
              id="ship-courier"
              list="ship-courier-options"
              autoComplete="off"
              maxLength={ORDER_LIMITS.courier}
              placeholder="mis. JNE REG"
              aria-invalid={!!errors.courier}
              aria-describedby={errors.courier ? "ship-courier-error" : undefined}
              {...form.register("courier")}
            />
            <datalist id="ship-courier-options">
              {COURIERS.map((courier) => (
                <option key={courier} value={courier} />
              ))}
            </datalist>
            {errors.courier && (
              <p id="ship-courier-error" className="text-xs text-destructive">
                {errors.courier.message}
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ship-tracking">Nomor resi</Label>
            <Input
              id="ship-tracking"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={ORDER_LIMITS.trackingNumber}
              aria-invalid={!!errors.trackingNumber}
              aria-describedby={errors.trackingNumber ? "ship-tracking-error" : undefined}
              {...form.register("trackingNumber")}
            />
            {errors.trackingNumber && (
              <p id="ship-tracking-error" className="text-xs text-destructive">
                {errors.trackingNumber.message}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={action.pending}>
              {action.pending ? "Menyimpan…" : "Tandai dikirim"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
