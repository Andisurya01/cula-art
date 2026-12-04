// Integrasi ke database test: tab Toko (Fase 8) — toko aktif + batas bayar (tidak bisa dinyalakan selama
// halaman hukum berisi [ISI: …]), zona ongkir (S8: satu provinsi hanya di satu zona aktif), urutan/hapus
// zona, dan data halaman tanpa nilai kunci.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { db, resetDatabase } from "@/test/db";
import { routes } from "@/lib/routes";
import { requireAdmin } from "@/features/auth/dal";
import { legalPagesReady } from "@/features/legal/queries";
import {
  createShippingZone,
  deleteShippingZone,
  moveShippingZone,
  setShippingZoneActive,
  updatePublicProfile,
  updateShippingZone,
  updateShopSettings,
} from "./actions";
import { getSettings, getShopSettingsPageData, SETTING_ID } from "./queries";
import { DEFAULT_POSTING_SLOTS } from "./schema";

vi.mock("@/features/auth/dal", () => ({
  requireAdmin: vi.fn(async () => ({ sessionId: "s", user: { id: "u", email: "a@b.c" } })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Kesiapan halaman hukum memakai implementasi asli (profil default = masih ada penanda); test yang butuh
// kondisi "siap" mengganti hasil `legalPagesReady` sekali.
vi.mock("@/features/legal/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/legal/queries")>();
  return { ...actual, legalPagesReady: vi.fn(actual.legalPagesReady) };
});

function legalReadyOnce() {
  vi.mocked(legalPagesReady).mockResolvedValueOnce(true);
}

const JAWA = { name: "Jawa", feeIdr: "25.000", provinces: ["JB", "JT", "JK"], isActive: true };

function expectShopRevalidated() {
  expect(revalidatePath).toHaveBeenCalledWith(routes.studio.settings);
  // revalidateShop(): seluruh layout Galeri (tombol Beli, checkout) + Beranda.
  expect(revalidatePath).toHaveBeenCalledWith(routes.gallery.home, "layout");
  expect(revalidatePath).toHaveBeenCalledWith(routes.studio.home);
}

async function zoneNames() {
  const zones = await db.shippingZone.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }], select: { name: true } });
  return zones.map((z) => z.name);
}

async function createZone(input: Record<string, unknown>): Promise<string> {
  const result = await createShippingZone(input);
  if (!result.ok) throw new Error(result.error);
  return result.data.id;
}

beforeEach(async () => {
  await resetDatabase();
  vi.clearAllMocks();
});

afterEach(() => {
  delete process.env.PAYMENT_MOCK;
});

describe("updateShopSettings", () => {
  it("menyalakan toko dan menyimpan batas bayar; baris Setting baru tetap berisi default lain", async () => {
    expect(await db.setting.count()).toBe(0);
    legalReadyOnce();

    const result = await updateShopSettings({ shopEnabled: true, paymentWindowMin: 90 });

    expect(result).toEqual({ ok: true, data: undefined });
    expect(requireAdmin).toHaveBeenCalledTimes(1);
    const settings = await getSettings();
    expect(settings.shop).toEqual({ enabled: true, paymentWindowMin: 90 });
    expect(settings.postingSlots).toEqual(DEFAULT_POSTING_SLOTS);
    expectShopRevalidated();
  });

  it("mematikan lagi (toggle) tanpa menyentuh field Setting lain", async () => {
    await db.setting.create({ data: { id: SETTING_ID, siteName: "Galeri Andi", weeklyPostTarget: 5, shopEnabled: true } });

    expect((await updateShopSettings({ shopEnabled: false, paymentWindowMin: 60 })).ok).toBe(true);

    expect(await db.setting.findUniqueOrThrow({ where: { id: SETTING_ID } })).toMatchObject({
      shopEnabled: false,
      paymentWindowMin: 60,
      siteName: "Galeri Andi",
      weeklyPostTarget: 5,
    });
  });

  it.each([14, 1441, 0, 30.5])("batas bayar %s menit ditolak dan tidak mengubah data", async (paymentWindowMin) => {
    legalReadyOnce();
    await updateShopSettings({ shopEnabled: true, paymentWindowMin: 60 });
    vi.mocked(revalidatePath).mockClear();

    const result = await updateShopSettings({ shopEnabled: false, paymentWindowMin });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors?.paymentWindowMin?.[0]).toMatch(/menit/);
    expect((await getSettings()).shop).toEqual({ enabled: true, paymentWindowMin: 60 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("tanpa login ditolak sebelum menyentuh data", async () => {
    vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("redirect"));

    await expect(updateShopSettings({ shopEnabled: true, paymentWindowMin: 60 })).rejects.toThrow("redirect");

    expect(await db.setting.count()).toBe(0);
  });
});

describe("updateShopSettings: halaman hukum (keputusan 3 Des 2026)", () => {
  it("menyalakan toko ditolak selama ada penanda [ISI: …] (profil default: kontak kosong ikut jadi penanda)", async () => {
    const pages = (await getShopSettingsPageData()).legal;
    expect(pages.map((page) => page.label)).toEqual(["Syarat & Ketentuan", "Kebijakan Privasi", "Pengembalian"]);
    expect(pages.some((page) => page.placeholders > 0)).toBe(true);
    vi.mocked(revalidatePath).mockClear();

    const result = await updateShopSettings({ shopEnabled: true, paymentWindowMin: 45 });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/^Toko belum bisa diaktifkan: halaman hukum masih berisi penanda \[ISI: …\]/);
    for (const page of pages.filter((p) => p.placeholders > 0)) {
      expect(result.error).toContain(`${page.label} (${page.placeholders} isian)`);
    }
    expect(result.fieldErrors?.shopEnabled?.[0]).toBe(result.error);
    expect((await getSettings()).shop).toEqual({ enabled: false, paymentWindowMin: 60 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("mematikan toko selalu boleh, juga saat halaman hukum belum lengkap", async () => {
    await db.setting.create({ data: { id: SETTING_ID, shopEnabled: true } });

    const result = await updateShopSettings({ shopEnabled: false, paymentWindowMin: 60 });

    expect(result.ok).toBe(true);
    expect((await getSettings()).shop.enabled).toBe(false);
    expect(legalPagesReady).not.toHaveBeenCalled();
  });

  it("toko yang sudah aktif tetap bisa menyimpan batas bayar (bukan menyalakan ulang)", async () => {
    await db.setting.create({ data: { id: SETTING_ID, shopEnabled: true } });

    const result = await updateShopSettings({ shopEnabled: true, paymentWindowMin: 120 });

    expect(result.ok).toBe(true);
    expect((await getSettings()).shop).toEqual({ enabled: true, paymentWindowMin: 120 });
    expect(legalPagesReady).not.toHaveBeenCalled();
  });

  it("toko aktif + halaman hukum lengkap: profil yang membuat halaman hukum kembali berisi penanda ditolak", async () => {
    await db.setting.create({ data: { id: SETTING_ID, shopEnabled: true, city: "Bandung", contactEmail: "halo@contoh.id" } });
    const profile = { siteName: "Galeri", city: "", whatsapp: "", contactEmail: "" };

    legalReadyOnce();
    const blocked = await updatePublicProfile(profile);
    expect(blocked).toMatchObject({ ok: false });
    if (!blocked.ok) expect(blocked.error).toMatch(/^Toko sedang aktif/);
    expect(await db.setting.findUniqueOrThrow({ where: { id: SETTING_ID } })).toMatchObject({ city: "Bandung", contactEmail: "halo@contoh.id" });

    // Halaman hukum memang belum lengkap (isi file masih berpenanda): profil tidak memperburuk apa pun → boleh.
    expect((await updatePublicProfile(profile)).ok).toBe(true);

    // Toko mati → profil bebas diubah.
    await db.setting.update({ where: { id: SETTING_ID }, data: { shopEnabled: false, city: "Bandung" } });
    legalReadyOnce();
    expect((await updatePublicProfile(profile)).ok).toBe(true);
  });

  it("halaman hukum lengkap: toko bisa dinyalakan", async () => {
    legalReadyOnce();
    expect((await updateShopSettings({ shopEnabled: true, paymentWindowMin: 60 })).ok).toBe(true);
    expect((await getSettings()).shop.enabled).toBe(true);
  });
});

describe("zona ongkir", () => {
  it("membuat zona: tarif '25.000' jadi 25000, provinsi unik terurut, urutan di akhir", async () => {
    await createZone(JAWA);
    await createZone({ name: "Bali", feeIdr: 0, provinces: ["BA"], isActive: true });

    const zones = await db.shippingZone.findMany({ orderBy: { order: "asc" } });
    expect(zones.map(({ name, feeIdr, provinces, isActive, order }) => ({ name, feeIdr, provinces, isActive, order }))).toEqual([
      { name: "Jawa", feeIdr: 25_000, provinces: ["JK", "JB", "JT"], isActive: true, order: 0 },
      { name: "Bali", feeIdr: 0, provinces: ["BA"], isActive: true, order: 1 },
    ]);
    expectShopRevalidated();
  });

  it("provinsi yang sudah ada di zona aktif lain ditolak dengan nama provinsi dan zonanya", async () => {
    await createZone(JAWA);
    vi.mocked(revalidatePath).mockClear();

    const result = await createShippingZone({ name: "Barat", feeIdr: "30.000", provinces: ["BT", "JB"], isActive: true });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe(
      'Provinsi Jawa Barat sudah ada di zona aktif "Jawa". Satu provinsi hanya boleh ada di satu zona aktif.',
    );
    expect(result.fieldErrors?.provinces?.[0]).toBe(result.error);
    expect(await zoneNames()).toEqual(["Jawa"]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("zona nonaktif boleh memuat provinsi zona aktif lain, tetapi tidak bisa diaktifkan selama bentrok", async () => {
    await createZone(JAWA);
    const draftId = await createZone({ name: "Promo Jabar", feeIdr: "10.000", provinces: ["JB"], isActive: false });

    const activate = await setShippingZoneActive({ id: draftId, isActive: true });
    expect(activate.ok).toBe(false);
    if (!activate.ok) expect(activate.error).toMatch(/Jawa Barat sudah ada di zona aktif "Jawa"/);

    const toActive = await updateShippingZone({ id: draftId, name: "Promo Jabar", feeIdr: "10.000", provinces: ["JB"], isActive: true });
    expect(toActive.ok).toBe(false);

    expect((await db.shippingZone.findUniqueOrThrow({ where: { id: draftId } })).isActive).toBe(false);
  });

  it("menonaktifkan zona lama membebaskan provinsinya untuk zona lain", async () => {
    const jawaId = await createZone(JAWA);
    expect((await setShippingZoneActive({ id: jawaId, isActive: false })).ok).toBe(true);

    expect((await createShippingZone({ name: "Jabar", feeIdr: "15.000", provinces: ["JB"], isActive: true })).ok).toBe(true);
    expect((await setShippingZoneActive({ id: jawaId, isActive: true })).ok).toBe(false);
  });

  it("mengubah zona sendiri tidak bentrok dengan versi lamanya; tarif dan provinsi tersimpan", async () => {
    const id = await createZone(JAWA);

    const result = await updateShippingZone({ id, name: "Jawa & Banten", feeIdr: "Rp 27.500", provinces: ["JB", "JT", "JK", "BT"], isActive: true });

    expect(result.ok).toBe(true);
    expect(await db.shippingZone.findUniqueOrThrow({ where: { id } })).toMatchObject({
      name: "Jawa & Banten",
      feeIdr: 27_500,
      provinces: ["JK", "JB", "BT", "JT"],
    });
  });

  it("nama zona ganda (tanpa beda huruf besar/kecil) ditolak", async () => {
    await createZone(JAWA);

    const result = await createShippingZone({ name: "JAWA", feeIdr: 1, provinces: ["BA"], isActive: false });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.name?.[0]).toMatch(/sudah ada/);
  });

  it("input tidak valid ditolak per field (tarif desimal/negatif, tanpa provinsi, provinsi asing)", async () => {
    const result = await createShippingZone({ name: "", feeIdr: "25,5", provinces: ["XX"], isActive: true });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["feeIdr", "name", "provinces"]);

    expect((await createShippingZone({ ...JAWA, feeIdr: -1 })).ok).toBe(false);
    expect((await createShippingZone({ ...JAWA, provinces: [] })).ok).toBe(false);
    expect(await db.shippingZone.count()).toBe(0);
  });

  it("dua simpan bersamaan dengan provinsi yang sama: hanya satu yang berhasil", async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, (_, i) => createShippingZone({ name: `Zona ${i}`, feeIdr: 10_000, provinces: ["BA", `${["JB", "JT", "JK", "BT"][i]}`], isActive: true })),
    );

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.shippingZone.count()).toBe(1);
  });

  it("urutkan naik/turun; di ujung tidak berubah", async () => {
    await createZone({ name: "A", feeIdr: 1, provinces: ["AC"], isActive: true });
    const b = await createZone({ name: "B", feeIdr: 1, provinces: ["BA"], isActive: true });
    const c = await createZone({ name: "C", feeIdr: 1, provinces: ["PA"], isActive: true });

    expect((await moveShippingZone({ id: c, direction: "up" })).ok).toBe(true);
    expect(await zoneNames()).toEqual(["A", "C", "B"]);
    expect((await moveShippingZone({ id: b, direction: "down" })).ok).toBe(true);
    expect(await zoneNames()).toEqual(["A", "C", "B"]);
  });

  it("hapus zona: pesanan lama tetap menyimpan nama zona (snapshot), pesanan tidak berubah", async () => {
    const id = await createZone(JAWA);
    const order = await db.order.create({
      data: {
        code: "GSK-261201-AAAA",
        statusToken: "t".repeat(22),
        status: "PAID",
        buyerName: "Budi",
        buyerEmail: "budi@contoh.id",
        buyerPhone: "6281234567890",
        address: "Jl. Melati 5",
        province: "JB",
        city: "Bandung",
        district: "Coblong",
        postalCode: "40132",
        subtotalIdr: 100_000,
        shippingIdr: 25_000,
        totalIdr: 125_000,
        shippingZone: "Jawa",
        expiresAt: new Date(),
      },
    });

    expect((await deleteShippingZone({ id })).ok).toBe(true);
    expect(await db.shippingZone.count()).toBe(0);
    expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: "PAID",
      shippingZone: "Jawa",
      shippingIdr: 25_000,
    });

    const again = await deleteShippingZone({ id });
    expect(again.ok).toBe(false);
  });

  it("zona yang tidak ada: ubah dan aktifkan ditolak dengan pesan ramah", async () => {
    expect(await updateShippingZone({ id: "tidak-ada", ...JAWA })).toEqual({ ok: false, error: "Zona tidak ditemukan. Muat ulang halaman." });
    expect((await setShippingZoneActive({ id: "tidak-ada", isActive: true })).ok).toBe(false);
  });

  it("tanpa login ditolak sebelum menyentuh data", async () => {
    vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("redirect"));
    await expect(createShippingZone(JAWA)).rejects.toThrow("redirect");
    expect(await db.shippingZone.count()).toBe(0);
  });
});

describe("getShopSettingsPageData", () => {
  it("zona urut, status konfigurasi tanpa nilai kunci, dan URL notifikasi dari SITE_URL", async () => {
    process.env.PAYMENT_MOCK = "1";
    await createZone({ name: "B", feeIdr: 1, provinces: ["BA"], isActive: false });
    await createZone(JAWA);

    const data = await getShopSettingsPageData();

    expect(data.enabled).toBe(false);
    expect(data.paymentWindowMin).toBe(60);
    expect(data.zones.map((z) => z.name)).toEqual(["B", "Jawa"]);
    expect(data.payment).toEqual({ mode: "mock", ready: true, reason: null });
    expect(data.mail).toEqual({ mode: "mock", ready: true, reason: null, ownerEmailSet: true });
    expect(data.notificationUrl).toBe("https://galeri.test/api/pembayaran/midtrans");
    expect(JSON.stringify(data)).not.toMatch(/mock-[0-9a-f]{16}/);
  });

  it("tanpa kunci: pembayaran belum siap dengan alasan, tanpa nilai env apa pun", async () => {
    const data = await getShopSettingsPageData();
    expect(data.payment).toEqual({ mode: null, ready: false, reason: "MIDTRANS_SERVER_KEY belum diisi" });
  });
});
