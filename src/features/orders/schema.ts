// Skema aksi menu Pesanan (dipakai form client dan Server Action). Aman di client.

import { z } from "zod";
import { ORDER_EMAIL_KINDS } from "@/features/shop/events";

export const ORDER_LIMITS = {
  courier: 60,
  trackingNumber: 60,
  note: 1000,
  refundNote: 500,
} as const;

/** Satu baris teks tanpa karakter kontrol (masuk linimasa dan email). */
const singleLine = (label: string, max: number) =>
  z
    .string({ error: `${label} wajib diisi` })
    .transform((v) => v.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1, `${label} wajib diisi`).max(max, `${label} maksimal ${max} karakter`));

/** Teks bebas beberapa baris; kosong → undefined. */
const optionalText = (label: string, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => v?.replace(/\r\n?/g, "\n").trim() || undefined)
    .pipe(z.string().max(max, `${label} maksimal ${max} karakter`).optional());

export const orderIdSchema = z.string({ error: "Pesanan tidak valid" }).trim().min(1, "Pesanan tidak valid").max(64, "Pesanan tidak valid");

export const orderRefSchema = z.object({ id: orderIdSchema });

/** Form "Kirim": kurir + nomor resi, keduanya wajib (→ email "dikirim" ke pembeli). */
export const shipOrderFormSchema = z.object({
  courier: singleLine("Kurir", ORDER_LIMITS.courier),
  trackingNumber: singleLine("Nomor resi", ORDER_LIMITS.trackingNumber),
});
export type ShipOrderFormValues = z.input<typeof shipOrderFormSchema>;
export type ShipOrderFormOutput = z.output<typeof shipOrderFormSchema>;

export const shipOrderSchema = shipOrderFormSchema.extend({ id: orderIdSchema });

export const refundOrderSchema = z.object({
  id: orderIdSchema,
  note: optionalText("Catatan", ORDER_LIMITS.refundNote),
});

export const orderNoteFormSchema = z.object({
  message: z
    .string({ error: "Catatan wajib diisi" })
    .transform((v) => v.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().min(1, "Catatan wajib diisi").max(ORDER_LIMITS.note, `Catatan maksimal ${ORDER_LIMITS.note} karakter`)),
});
export type OrderNoteFormValues = z.input<typeof orderNoteFormSchema>;
export type OrderNoteFormOutput = z.output<typeof orderNoteFormSchema>;

export const orderNoteSchema = orderNoteFormSchema.extend({ id: orderIdSchema });

/** `kind` kosong = email pembeli sesuai status pesanan sekarang. */
export const resendEmailSchema = z.object({
  id: orderIdSchema,
  kind: z.enum(ORDER_EMAIL_KINDS, { error: "Jenis email tidak dikenal" }).optional(),
});
