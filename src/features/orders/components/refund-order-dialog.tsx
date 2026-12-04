"use client";

import { useState } from "react";
import { HandCoins } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ORDER_LIMITS } from "../schema";

const COPY = {
  /** Pesanan dibayar ke atas (kartu status). */
  paid: {
    trigger: "Tandai dikembalikan dananya",
    title: (code: string) => `Tandai dana pesanan ${code} dikembalikan?`,
    description:
      "Studio tidak mengembalikan dana. Lakukan refund dulu lewat dashboard Midtrans, lalu tandai di sini. Status pesanan menjadi \"Dana dikembalikan\" dan tidak bisa diubah lagi. Ketersediaan karya tidak berubah: atur sendiri di menu Karya jika perlu.",
    placeholder: "mis. Refund penuh 2 Des, karya rusak saat dikirim",
  },
  /** Pembayaran terlambat untuk pesanan Kedaluwarsa/Dibatalkan (banner "Dana perlu dikembalikan"). */
  late: {
    trigger: "Tandai dana sudah dikembalikan",
    title: (code: string) => `Tandai dana pesanan ${code} sudah dikembalikan?`,
    description:
      "Studio tidak mengembalikan dana. Kembalikan dulu pembayaran ini lewat dashboard Midtrans dan kabari pembeli, lalu tandai di sini. Status pesanan menjadi \"Dana dikembalikan\", penanda \"Perlu refund\" hilang, dan status tidak bisa diubah lagi. Ketersediaan karya tidak berubah.",
    placeholder: "mis. Refund penuh 3 Des lewat dashboard Midtrans, pembeli sudah dikabari",
  },
} as const;

/** Konfirmasi "dana sudah dikembalikan" + catatan opsional (refund sendiri dilakukan di dashboard Midtrans). */
export function RefundOrderDialog({
  kind,
  code,
  disabled,
  triggerVariant = "ghost",
  onConfirm,
}: {
  kind: keyof typeof COPY;
  code: string;
  disabled: boolean;
  triggerVariant?: "ghost" | "outline";
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const copy = COPY[kind];
  const noteId = `refund-note-${kind}`;

  return (
    <AlertDialog onOpenChange={(open) => open && setNote("")}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant={triggerVariant} disabled={disabled}>
          <HandCoins />
          {copy.trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title(code)}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={noteId}>Catatan (opsional)</Label>
          <Textarea
            id={noteId}
            value={note}
            maxLength={ORDER_LIMITS.refundNote}
            placeholder={copy.placeholder}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => onConfirm(note)}>
            Tandai dikembalikan
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
