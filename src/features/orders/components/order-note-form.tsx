"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { StickyNote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addNoteToOrder } from "../actions";
import { ORDER_LIMITS, orderNoteFormSchema, type OrderNoteFormOutput, type OrderNoteFormValues } from "../schema";
import { useOrderAction } from "./use-order-action";

/** Catatan admin di linimasa (tidak terlihat pembeli). */
export function OrderNoteForm({ orderId }: { orderId: string }) {
  const { pending, run } = useOrderAction();
  const form = useForm<OrderNoteFormValues, unknown, OrderNoteFormOutput>({
    resolver: zodResolver(orderNoteFormSchema),
    defaultValues: { message: "" },
  });
  const error = form.formState.errors.message?.message;

  const onSubmit = form.handleSubmit((values) => {
    run(
      () => addNoteToOrder({ id: orderId, ...values }),
      () => {
        toast.success("Catatan ditambahkan");
        form.reset({ message: "" });
      },
    );
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-2" noValidate>
      <Label htmlFor="order-note">Tambah catatan</Label>
      <Textarea
        id="order-note"
        rows={2}
        maxLength={ORDER_LIMITS.note}
        placeholder="mis. Dibungkus kayu, dikirim Senin. Hanya terlihat di Studio."
        aria-invalid={!!error}
        aria-describedby={error ? "order-note-error" : undefined}
        {...form.register("message")}
      />
      {error && (
        <p id="order-note-error" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          <StickyNote />
          {pending ? "Menyimpan…" : "Tambah catatan"}
        </Button>
      </div>
    </form>
  );
}
