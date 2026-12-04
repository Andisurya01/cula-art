import { z } from "zod";
import { DEFAULT_SCORE_WEIGHTS, type ScoreWeights } from "@/lib/analytics/metrics";
import { normalizeWhatsapp } from "@/features/gallery/format";
import { parseCount, parsePercent } from "@/features/metrics/parse-count";
import { isProvinceCode, PROVINCES, type ProvinceCode } from "@/features/shop/provinces";

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam HH:mm");

export const postingSlotSchema = z.object({
  day: z.number().int().min(1).max(7), // ISO: 1 = Senin
  time: timeSchema,
});
export type PostingSlot = z.infer<typeof postingSlotSchema>;

export const postingSlotsSchema = z.array(postingSlotSchema).max(21);

export const DEFAULT_POSTING_SLOTS: PostingSlot[] = [
  { day: 2, time: "19:00" },
  { day: 4, time: "19:00" },
  { day: 6, time: "19:00" },
];

const weight = z.number().min(0).max(100);
export const scoreWeightsSchema = z.object({
  likes: weight,
  comments: weight,
  shares: weight,
  saves: weight,
  follows: weight,
}) satisfies z.ZodType<ScoreWeights>;

export const followerTargetSchema = z.object({
  tiktokFollowers: z.number().int().min(0).optional(),
  igFollowers: z.number().int().min(0).optional(),
  tiktokEr: z.number().min(0).max(100).optional(),
  igEr: z.number().min(0).max(100).optional(),
});
export type FollowerTarget = z.infer<typeof followerTargetSchema>;

/** Parse kolom JSON Setting dengan fallback ke default jika rusak/kosong. */
export function parsePostingSlots(json: string | null | undefined): PostingSlot[] {
  const parsed = postingSlotsSchema.safeParse(safeJson(json));
  return parsed.success ? sortSlots(parsed.data) : [];
}

export function parseScoreWeights(json: string | null | undefined): ScoreWeights {
  const parsed = scoreWeightsSchema.safeParse(safeJson(json));
  return parsed.success ? parsed.data : DEFAULT_SCORE_WEIGHTS;
}

export function parseFollowerTarget(json: string | null | undefined): FollowerTarget {
  const parsed = followerTargetSchema.safeParse(safeJson(json));
  return parsed.success ? parsed.data : {};
}

export function sortSlots(slots: PostingSlot[]): PostingSlot[] {
  return [...slots].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
}

function safeJson(json: string | null | undefined): unknown {
  if (!json) return undefined;
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Input form/action menu Pengaturan
// ---------------------------------------------------------------------------

export const idSchema = z.string().min(1, "ID tidak valid");

/** Jenis daftar master yang dikelola di Pengaturan. */
export const MASTER_KINDS = ["pillar", "format", "hookType", "checklist"] as const;
export type MasterKind = (typeof MASTER_KINDS)[number];

/** Daftar sederhana (cukup nama/label): format, tipe hook, item checklist. */
export const SIMPLE_LIST_KINDS = ["format", "hookType", "checklist"] as const;
export type SimpleListKind = (typeof SIMPLE_LIST_KINDS)[number];

export const pillarInputSchema = z.object({
  name: z.string().trim().min(1, "Nama pilar wajib diisi").max(60, "Nama maksimal 60 karakter"),
  description: z
    .string()
    .trim()
    .max(300, "Deskripsi maksimal 300 karakter")
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna harus kode hex, mis. #3b82f6"),
  targetShare: z
    .number({ error: "Porsi wajib angka" })
    .int("Porsi harus bilangan bulat")
    .min(0, "Porsi minimal 0%")
    .max(100, "Porsi maksimal 100%"),
});
export type PillarInput = z.input<typeof pillarInputSchema>;
export type PillarValues = z.output<typeof pillarInputSchema>;

export const updatePillarSchema = pillarInputSchema.extend({ id: idSchema });

export const simpleItemNameSchema = z
  .string()
  .trim()
  .min(1, "Nama wajib diisi")
  .max(120, "Maksimal 120 karakter");

export const createSimpleItemSchema = z.object({
  kind: z.enum(SIMPLE_LIST_KINDS),
  name: simpleItemNameSchema,
});

export const renameSimpleItemSchema = createSimpleItemSchema.extend({ id: idSchema });

export const setActiveSchema = z.object({
  kind: z.enum(MASTER_KINDS),
  id: idSchema,
  isActive: z.boolean(),
});

export const moveItemSchema = z.object({
  kind: z.enum(MASTER_KINDS),
  id: idSchema,
  direction: z.enum(["up", "down"]),
});

export const deleteItemSchema = z.object({
  kind: z.enum(MASTER_KINDS),
  id: idSchema,
});

/**
 * Target mingguan. Handle TikTok/Instagram pindah ke profil publik (`publicProfileSchema`);
 * key lain yang terkirim diabaikan Zod, jadi handle yang tersimpan tidak ikut terhapus.
 */
export const generalSettingsSchema = z.object({
  weeklyPostTarget: z
    .number({ error: "Target wajib angka" })
    .int("Target harus bilangan bulat")
    .min(1, "Target minimal 1 post per minggu")
    .max(14, "Target maksimal 14 post per minggu"),
});
export type GeneralSettingsInput = z.input<typeof generalSettingsSchema>;
export type GeneralSettingsValues = z.output<typeof generalSettingsSchema>;

// ---------------------------------------------------------------------------
// Profil publik Galeri (tab "Profil publik"). Field kosong disimpan null dan tidak tampil.
// ---------------------------------------------------------------------------

export const PROFILE_LIMITS = {
  siteName: 80,
  tagline: 160,
  bio: 500,
  aboutText: 5000,
  city: 80,
  contactEmail: 254,
  handle: 30,
} as const;

/** Satu baris: spasi/baris baru beruntun jadi satu spasi. */
function singleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Paragraf: baris baru dipertahankan (maks. satu baris kosong antar paragraf), spasi ujung dibuang. */
function paragraphs(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[^\S\n]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Teks opsional: dirapikan, dibatasi panjangnya; kosong → null. */
function optionalText(max: number, label: string, clean: (value: string) => string = singleLine) {
  return z
    .string()
    .nullish()
    .transform((v) => clean(v ?? ""))
    .pipe(z.string().max(max, `${label} maksimal ${max} karakter`))
    .transform((v) => (v === "" ? null : v));
}

const PROFILE_URL = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|tiktok\.com)\/+@?([^/?#]*)/i;

/** "@nama", "nama", atau tautan profil (instagram.com/nama/, tiktok.com/@nama) → "nama". */
export function cleanHandleInput(input: string | null | undefined): string {
  const value = (input ?? "").trim();
  const fromUrl = PROFILE_URL.exec(value);
  return (fromUrl ? fromUrl[1] : value).replace(/^@+/, "");
}

/** Handle akun: boleh diketik dengan "@" atau ditempel sebagai tautan profil; kosong → null. */
const handleSchema = z
  .string()
  .nullish()
  .transform(cleanHandleInput)
  .pipe(
    z
      .string()
      .max(PROFILE_LIMITS.handle, `Handle maksimal ${PROFILE_LIMITS.handle} karakter`)
      .regex(/^[A-Za-z0-9._]*$/, "Handle hanya boleh huruf, angka, titik, dan garis bawah"),
  )
  .transform((v) => (v === "" ? null : v));

/**
 * Nomor WhatsApp dari input bebas ("0812-3456-7890", "+62 812 …", "+62 (0)812 …", "62812…")
 * ke format `62…` lewat `normalizeWhatsapp` Galeri. Null jika kosong atau tidak valid
 * (huruf, terlalu pendek/panjang, bukan nomor Indonesia).
 */
export function normalizeWhatsappInput(input: string | null | undefined): string | null {
  const value = (input ?? "").trim();
  if (!/^[+\d\s().-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  // "+62 0812…" / "+62 (0)812…": angka 0 setelah kode negara dibuang.
  return normalizeWhatsapp(digits.startsWith("620") ? digits.slice(2) : digits);
}

export const WHATSAPP_ERROR = "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890 atau +62 812 3456 7890";

const whatsappSchema = z
  .string()
  .nullish()
  .transform((v, ctx) => {
    if (!v?.trim()) return null;
    const normalized = normalizeWhatsappInput(v);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: WHATSAPP_ERROR });
      return z.NEVER;
    }
    return normalized;
  });

const emailFormat = z.email();

const contactEmailSchema = z
  .string()
  .nullish()
  .transform((v, ctx) => {
    const value = (v ?? "").trim();
    if (value === "") return null;
    if (value.length > PROFILE_LIMITS.contactEmail || !emailFormat.safeParse(value).success) {
      ctx.addIssue({ code: "custom", message: "Email tidak valid, mis. nama@contoh.com" });
      return z.NEVER;
    }
    return value;
  });

/** Dipakai bersama form (zodResolver) dan aksi `updatePublicProfile`. Hasilnya idempoten. */
export const publicProfileSchema = z.object({
  siteName: z
    .string({ error: "Nama situs wajib diisi" })
    .transform(singleLine)
    .pipe(
      z
        .string()
        .min(1, "Nama situs wajib diisi")
        .max(PROFILE_LIMITS.siteName, `Nama situs maksimal ${PROFILE_LIMITS.siteName} karakter`),
    ),
  tagline: optionalText(PROFILE_LIMITS.tagline, "Tagline"),
  bio: optionalText(PROFILE_LIMITS.bio, "Bio singkat"),
  aboutText: optionalText(PROFILE_LIMITS.aboutText, "Cerita Tentang", paragraphs),
  city: optionalText(PROFILE_LIMITS.city, "Kota"),
  whatsapp: whatsappSchema,
  contactEmail: contactEmailSchema,
  igHandle: handleSchema,
  tiktokHandle: handleSchema,
});
export type PublicProfileInput = z.input<typeof publicProfileSchema>;
export type PublicProfileValues = z.output<typeof publicProfileSchema>;

/** Slot posting dari form Pengaturan: tidak boleh ada hari+jam yang sama. */
export const postingSlotsInputSchema = postingSlotsSchema
  .max(21, "Maksimal 21 slot")
  .refine((slots) => !hasDuplicateSlot(slots), "Slot hari dan jam yang sama sudah ada");

export function slotKey(slot: PostingSlot): string {
  return `${slot.day}-${slot.time}`;
}

export function hasDuplicateSlot(slots: PostingSlot[]): boolean {
  return new Set(slots.map(slotKey)).size !== slots.length;
}

const weightInput = z
  .number({ error: "Bobot wajib angka" })
  .min(0, "Bobot minimal 0")
  .max(100, "Bobot maksimal 100");
export const scoreWeightsInputSchema = z.object({
  likes: weightInput,
  comments: weightInput,
  shares: weightInput,
  saves: weightInput,
  follows: weightInput,
}) satisfies z.ZodType<ScoreWeights>;

// ---------------------------------------------------------------------------
// Target 3 bulan (tab Jadwal). Opsional (D11): kosong berarti target itu tidak diisi.
// Idempoten: menerima teks dari form maupun angka hasil parse, karena client mengirim hasil resolver.
// ---------------------------------------------------------------------------

function isEmptyTarget(value: string | number | null | undefined): value is "" | null | undefined {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}

const targetFollowers = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value, ctx) => {
    if (isEmptyTarget(value)) return undefined;
    // Angka non-bulat ditolak di sini: `parseCount("12.345")` akan membacanya sebagai dua belas ribu.
    const parsed =
      typeof value === "number" && !Number.isInteger(value) ? null : parseCount(String(value));
    if (parsed === null) {
      ctx.addIssue({ code: "custom", message: "Isi angka, mis. 12.345 atau 12,3K" });
      return z.NEVER;
    }
    return parsed;
  });

const targetEr = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value, ctx) => {
    if (isEmptyTarget(value)) return undefined;
    const parsed = typeof value === "number" ? value : parsePercent(value);
    if (parsed === null || parsed < 0) {
      ctx.addIssue({ code: "custom", message: "Isi persen, mis. 8,5" });
      return z.NEVER;
    }
    if (parsed > 100) {
      ctx.addIssue({ code: "custom", message: "Target ER maksimal 100%" });
      return z.NEVER;
    }
    return parsed;
  });

/** Dipakai bersama form (zodResolver) dan aksi `updateFollowerTarget`. Field kosong tidak ikut ke hasil. */
export const followerTargetInputSchema = z
  .object({
    tiktokFollowers: targetFollowers,
    igFollowers: targetFollowers,
    tiktokEr: targetEr,
    igEr: targetEr,
  })
  .transform((values): FollowerTarget =>
    Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)),
  )
  .pipe(followerTargetSchema);
export type FollowerTargetInput = z.input<typeof followerTargetInputSchema>;
export type FollowerTargetValues = z.output<typeof followerTargetInputSchema>;

// ---------------------------------------------------------------------------
// Toko (tab "Toko", Fase 8): toko aktif, batas waktu bayar, dan zona ongkir (S8).
// Dipakai bersama form (zodResolver) dan aksi; hasilnya idempoten (angka/kode diterima lagi).
// ---------------------------------------------------------------------------

/** Batas waktu bayar (menit): juga expiry halaman bayar Midtrans dan lama karya berstatus Dipesan. */
export const PAYMENT_WINDOW_LIMITS = { min: 15, max: 1440 } as const;

export const shopSettingsSchema = z.object({
  shopEnabled: z.boolean({ error: "Status toko tidak valid" }),
  paymentWindowMin: z
    .number({ error: "Batas waktu wajib angka (menit)" })
    .int("Batas waktu harus menit bulat")
    .min(PAYMENT_WINDOW_LIMITS.min, `Batas waktu minimal ${PAYMENT_WINDOW_LIMITS.min} menit`)
    .max(PAYMENT_WINDOW_LIMITS.max, "Batas waktu maksimal 1.440 menit (24 jam)"),
});
export type ShopSettingsInput = z.input<typeof shopSettingsSchema>;
export type ShopSettingsValues = z.output<typeof shopSettingsSchema>;

export const ZONE_LIMITS = {
  name: 60,
  /** Tarif ongkir per pesanan maksimal Rp 100 juta (jauh di atas tarif wajar; cegah salah ketik). */
  maxFeeIdr: 100_000_000,
  maxZones: 50,
} as const;

/**
 * Tarif dari input bebas: `25000`, `"25000"`, `"25.000"`, `"Rp 25.000"`, `"Rp25.000,00"` → 25000.
 * Null jika bukan Rupiah bulat (desimal, huruf, minus, titik ribuan tidak beraturan).
 */
export function parseRupiahInput(value: string | number): number | null {
  if (typeof value === "number") return Number.isSafeInteger(value) ? value : null;
  const cleaned = value.trim().replace(/^rp\.?\s*/i, "").replace(/\s/g, "");
  const match = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,0{1,2})?$/.exec(cleaned);
  if (!match) return null;
  const parsed = Number(match[1].replace(/\./g, ""));
  return Number.isSafeInteger(parsed) ? parsed : null;
}

const PROVINCE_ORDER = new Map<string, number>(PROVINCES.map((p, index) => [p.code, index]));

/** Kode provinsi unik, urut seperti daftar `PROVINCES` (barat ke timur). Kode tak dikenal dibuang. */
export function sortProvinceCodes(codes: readonly string[]): ProvinceCode[] {
  return [...new Set(codes)]
    .filter((code): code is ProvinceCode => PROVINCE_ORDER.has(code))
    .sort((a, b) => PROVINCE_ORDER.get(a)! - PROVINCE_ORDER.get(b)!);
}

const zoneFeeSchema = z
  .union([z.string(), z.number()], { error: "Tarif wajib diisi (0 = gratis ongkir)" })
  .transform((value, ctx) => {
    if (typeof value === "string" && value.trim() === "") {
      ctx.addIssue({ code: "custom", message: "Tarif wajib diisi (0 = gratis ongkir)" });
      return z.NEVER;
    }
    const parsed = parseRupiahInput(value);
    if (parsed === null) {
      ctx.addIssue({ code: "custom", message: "Isi tarif Rupiah bulat, mis. 25.000" });
      return z.NEVER;
    }
    return parsed;
  })
  .pipe(
    z
      .number()
      .min(0, "Tarif tidak boleh negatif")
      .max(ZONE_LIMITS.maxFeeIdr, "Tarif maksimal Rp 100.000.000"),
  );

/** Input `string[]` (nilai form dan data tersimpan), hasil kode unik yang dikenal dan terurut. */
const zoneProvincesSchema = z
  .array(z.string(), { error: "Pilih provinsi" })
  .refine((codes) => codes.every(isProvinceCode), "Provinsi tidak dikenal")
  .transform((codes) => sortProvinceCodes(codes))
  .refine((codes) => codes.length > 0, "Pilih minimal satu provinsi");

export const shippingZoneInputSchema = z.object({
  name: z
    .string({ error: "Nama zona wajib diisi" })
    .transform(singleLine)
    .pipe(
      z
        .string()
        .min(1, "Nama zona wajib diisi")
        .max(ZONE_LIMITS.name, `Nama zona maksimal ${ZONE_LIMITS.name} karakter`),
    ),
  feeIdr: zoneFeeSchema,
  provinces: zoneProvincesSchema,
  isActive: z.boolean({ error: "Status zona tidak valid" }),
});
export type ShippingZoneFormInput = z.input<typeof shippingZoneInputSchema>;
export type ShippingZoneValues = z.output<typeof shippingZoneInputSchema>;

export const updateShippingZoneSchema = shippingZoneInputSchema.extend({ id: idSchema });

export const shippingZoneActiveSchema = z.object({ id: idSchema, isActive: z.boolean() });

export const moveShippingZoneSchema = z.object({ id: idSchema, direction: z.enum(["up", "down"]) });

export const deleteShippingZoneSchema = z.object({ id: idSchema });
