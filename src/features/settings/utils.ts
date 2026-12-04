// Fungsi murni untuk menu Pengaturan (tanpa Prisma/React) — diuji di utils.test.ts dan shop.test.ts.

import { duplicateProvinces } from "@/features/shop/pricing";
import { PROVINCES, provinceName } from "@/features/shop/provinces";
import {
  slotKey,
  sortProvinceCodes,
  sortSlots,
  type FollowerTarget,
  type PostingSlot,
} from "./schema";

// ---------------------------------------------------------------------------
// Tab Pengaturan di URL (`?tab=toko`, `routes.studio.settingsTab`)
// ---------------------------------------------------------------------------

export const SETTINGS_TABS = [
  "pilar",
  "format",
  "checklist",
  "jadwal",
  "skor",
  "profil",
  "toko",
  "ai",
  "keamanan",
  "ekspor",
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];
export const DEFAULT_SETTINGS_TAB: SettingsTab = "pilar";

/** Nilai `?tab=` dari URL; tidak dikenal/kosong → tab pertama. */
export function parseSettingsTab(value: string | string[] | undefined): SettingsTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return SETTINGS_TABS.find((tab) => tab === raw) ?? DEFAULT_SETTINGS_TAB;
}

// ---------------------------------------------------------------------------
// Toko: zona ongkir (S8) dan batas waktu bayar
// ---------------------------------------------------------------------------

export type ZoneLike = { id: string; name: string; provinces: readonly string[]; isActive: boolean };

/** Id sementara untuk zona yang belum disimpan (id cuid tidak pernah sama). */
export const NEW_ZONE_ID = "__baru__";

export type ZoneConflict = { code: string; province: string; zoneName: string };

/**
 * Provinsi milik `candidate` yang sudah ada di zona aktif lain (satu provinsi hanya boleh di satu zona
 * aktif). Zona nonaktif tidak pernah bentrok. Bentrok lama antarzona lain (bukan `candidate`) tidak
 * dilaporkan di sini, supaya zona yang tidak terkait tetap bisa disimpan.
 */
export function zoneConflicts(zones: readonly ZoneLike[], candidate: ZoneLike): ZoneConflict[] {
  if (!candidate.isActive) return [];
  const others = zones.filter((zone) => zone.id !== candidate.id);
  const own = new Set(candidate.provinces);
  const codes = duplicateProvinces([...others, candidate]).filter((code) => own.has(code));
  return sortProvinceCodes(codes).map((code) => ({
    code,
    province: provinceName(code),
    zoneName: others.find((zone) => zone.isActive && zone.provinces.includes(code))?.name ?? "",
  }));
}

/** "a", "a dan b", "a, b, dan c". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 2) return names.join(" dan ");
  return `${names.slice(0, -1).join(", ")}, dan ${names[names.length - 1]}`;
}

/** Pesan bentrok yang menyebut nama provinsi dan zonanya, mis. `Provinsi Bali sudah ada di zona aktif "Bali & NTB". …` */
export function zoneConflictMessage(conflicts: readonly ZoneConflict[]): string {
  const byZone = new Map<string, string[]>();
  for (const conflict of conflicts) {
    byZone.set(conflict.zoneName, [...(byZone.get(conflict.zoneName) ?? []), conflict.province]);
  }
  const parts = [...byZone].map(
    ([zoneName, provinces]) => `${joinNames(provinces)} sudah ada di zona aktif "${zoneName}"`,
  );
  return `Provinsi ${parts.join("; ")}. Satu provinsi hanya boleh ada di satu zona aktif.`;
}

/** Provinsi yang belum masuk zona aktif mana pun (pembeli dari sana tidak bisa checkout), urut `PROVINCES`. */
export function uncoveredProvinces(
  zones: readonly Pick<ZoneLike, "provinces" | "isActive">[],
): { code: string; name: string }[] {
  const covered = new Set(zones.filter((zone) => zone.isActive).flatMap((zone) => zone.provinces));
  return PROVINCES.filter((province) => !covered.has(province.code)).map(({ code, name }) => ({ code, name }));
}

/** Zona aktif lain yang memuat setiap provinsi (untuk keterangan di pemilih provinsi). */
export function provinceOwners(zones: readonly ZoneLike[], excludeId: string): Map<string, string> {
  const owners = new Map<string, string>();
  for (const zone of zones) {
    if (zone.id === excludeId || !zone.isActive) continue;
    for (const code of zone.provinces) if (!owners.has(code)) owners.set(code, zone.name);
  }
  return owners;
}

/** Tarif tersimpan → teks input dengan titik ribuan: 25000 → "25.000" (tanpa Intl, sama di server dan browser). */
export function feeInputValue(feeIdr: number): string {
  return String(feeIdr).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Lama dalam menit → teks: 45 → "45 menit", 60 → "1 jam", 90 → "1 jam 30 menit", 1440 → "24 jam". */
export function formatMinutes(total: number): string {
  if (!Number.isFinite(total) || total < 0) return "";
  const minutes = Math.round(total);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} menit`;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`;
}

/** Halaman hukum yang masih berisi penanda `[ISI: …]` (syarat menyalakan toko, keputusan 3 Des 2026). */
export function incompleteLegalPages<T extends { placeholders: number }>(pages: readonly T[]): T[] {
  return pages.filter((page) => page.placeholders > 0);
}

/** "1 isian belum diisi" / "Siap". */
export function legalPageStatus(placeholders: number): string {
  return placeholders > 0 ? `${placeholders} isian belum diisi` : "Siap";
}

/**
 * Pesan penolakan saat toko dinyalakan sebelum halaman hukum lengkap; menyebut halaman dan jumlah isiannya,
 * mis. `… Syarat & Ketentuan (3 isian) dan Kebijakan Privasi (1 isian). …`.
 */
export function legalNotReadyMessage(pages: readonly { label: string; placeholders: number }[]): string {
  const list = joinNames(incompleteLegalPages(pages).map((page) => `${page.label} (${page.placeholders} isian)`));
  return (
    `Toko belum bisa diaktifkan: halaman hukum masih berisi penanda [ISI: …] yang belum diisi, yaitu ${list}. ` +
    "Lengkapi dulu (lihat Pratinjau di bagian Halaman hukum), lalu aktifkan lagi."
  );
}

/** URL notifikasi yang bisa dihubungi Midtrans: https dan bukan localhost/alamat lokal. */
export function isPublicHttpsUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "https:") return false;
    return !(
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      /^127\./.test(hostname) ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
      hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

/**
 * Pindahkan `id` satu langkah ke atas/bawah dalam daftar berurutan.
 * Mengembalikan daftar baru, atau `null` jika tidak ada perubahan (sudah di ujung / id tidak ada).
 */
export function moveId(ids: string[], id: string, direction: "up" | "down"): string[] | null {
  const index = ids.indexOf(id);
  if (index === -1) return null;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= ids.length) return null;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Total porsi target (%) dari pilar yang aktif saja. */
export function activeShareTotal(pillars: { targetShare: number; isActive: boolean }[]): number {
  return pillars.reduce((sum, p) => (p.isActive ? sum + p.targetShare : sum), 0);
}

export type AddSlotResult =
  | { ok: true; slots: PostingSlot[] }
  | { ok: false; error: string };

/** Tambah slot posting: tolak duplikat (hari + jam sama), hasil diurutkan Senin → Minggu. */
export function addSlot(slots: PostingSlot[], slot: PostingSlot, max = 21): AddSlotResult {
  if (slots.some((s) => slotKey(s) === slotKey(slot))) {
    return { ok: false, error: "Slot hari dan jam itu sudah ada" };
  }
  if (slots.length >= max) return { ok: false, error: `Maksimal ${max} slot` };
  return { ok: true, slots: sortSlots([...slots, slot]) };
}

/** Hapus slot berdasarkan hari + jam. */
export function removeSlot(slots: PostingSlot[], slot: PostingSlot): PostingSlot[] {
  const key = slotKey(slot);
  return slots.filter((s) => slotKey(s) !== key);
}

/** Target tersimpan → teks form Target 3 bulan; yang belum diisi jadi string kosong, ER memakai koma. */
export function followerTargetFormValues(target: FollowerTarget): Record<keyof FollowerTarget, string> {
  const count = (value: number | undefined) => (value === undefined ? "" : String(value));
  const percent = (value: number | undefined) => count(value).replace(".", ",");
  return {
    tiktokFollowers: count(target.tiktokFollowers),
    igFollowers: count(target.igFollowers),
    tiktokEr: percent(target.tiktokEr),
    igEr: percent(target.igEr),
  };
}
