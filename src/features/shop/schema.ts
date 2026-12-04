// Skema checkout (S3), dipakai form client dan Server Action publik. Harga, ongkir, dan total TIDAK ada
// di skema: server membacanya sendiri dari database (field tambahan dari client dibuang Zod).

import { z } from "zod";
import { normalizeWhatsapp } from "@/features/gallery/format";
import { isValidSlug } from "@/lib/slug";
import { MAX_ITEMS_PER_ORDER } from "./pricing";
import { PROVINCE_CODES } from "./provinces";

export const CHECKOUT_LIMITS = {
  name: 100,
  email: 254,
  address: 500,
  city: 100,
  district: 100,
  note: 500,
} as const;

const text = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} wajib diisi` })
    .transform((v) => v.replace(/\s+/g, " ").trim())
    .pipe(
      z
        .string()
        .min(min, min <= 1 ? `${label} wajib diisi` : `${label} minimal ${min} karakter`)
        .max(max, `${label} maksimal ${max} karakter`),
    );

/** Slug karya di keranjang (pengenal publik; Galeri tidak pernah mengirim id internal). */
export const cartSlugSchema = z.string().refine(isValidSlug, "Karya tidak valid");

export const cartSlugsSchema = z
  .array(cartSlugSchema)
  .min(1, "Keranjang kosong")
  .max(MAX_ITEMS_PER_ORDER, `Maksimal ${MAX_ITEMS_PER_ORDER} karya per pesanan`)
  .refine((slugs) => new Set(slugs).size === slugs.length, "Karya ganda di keranjang");

export const checkoutSchema = z.object({
  name: text("Nama", 2, CHECKOUT_LIMITS.name),
  email: z
    .string({ error: "Email wajib diisi" })
    .trim()
    .toLowerCase()
    .max(CHECKOUT_LIMITS.email, "Email terlalu panjang")
    .pipe(z.email("Format email tidak valid")),
  phone: z
    .string({ error: "Nomor WhatsApp wajib diisi" })
    .transform((v, ctx) => {
      const normalized = normalizeWhatsapp(v);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: "Nomor WhatsApp tidak valid (contoh 0812…)" });
        return z.NEVER;
      }
      return normalized;
    }),
  address: z
    .string({ error: "Alamat wajib diisi" })
    .transform((v) => v.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").trim())
    .pipe(
      z
        .string()
        .min(10, "Alamat minimal 10 karakter (jalan, nomor, RT/RW)")
        .max(CHECKOUT_LIMITS.address, `Alamat maksimal ${CHECKOUT_LIMITS.address} karakter`),
    ),
  province: z.enum(PROVINCE_CODES, { error: "Pilih provinsi" }),
  city: text("Kota/kabupaten", 2, CHECKOUT_LIMITS.city),
  district: text("Kecamatan", 2, CHECKOUT_LIMITS.district),
  postalCode: z.string({ error: "Kode pos wajib diisi" }).trim().regex(/^\d{5}$/, "Kode pos 5 angka"),
  note: z
    .string()
    .optional()
    .transform((v) => (v ?? "").replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().max(CHECKOUT_LIMITS.note, `Catatan maksimal ${CHECKOUT_LIMITS.note} karakter`))
    .transform((v) => v || null),
  items: cartSlugsSchema,
  agreeTerms: z.literal(true, { error: "Setujui Syarat & Ketentuan untuk melanjutkan" }),
});

/** Nilai form (sebelum transformasi), untuk React Hook Form. */
export type CheckoutFormValues = z.input<typeof checkoutSchema>;
export type CheckoutInput = z.output<typeof checkoutSchema>;
