// Unit test tab Toko (Fase 8): schema toko/zona ongkir dan helper murni zona (S8).

import { describe, expect, it } from "vitest";
import { PROVINCES } from "@/features/shop/provinces";
import {
  parseRupiahInput,
  shippingZoneInputSchema,
  shopSettingsSchema,
  sortProvinceCodes,
  updateShippingZoneSchema,
} from "./schema";
import {
  DEFAULT_SETTINGS_TAB,
  feeInputValue,
  formatMinutes,
  incompleteLegalPages,
  isPublicHttpsUrl,
  legalNotReadyMessage,
  legalPageStatus,
  NEW_ZONE_ID,
  parseSettingsTab,
  provinceOwners,
  uncoveredProvinces,
  zoneConflictMessage,
  zoneConflicts,
  type ZoneLike,
} from "./utils";

const zone = (id: string, name: string, provinces: string[], isActive = true): ZoneLike => ({
  id,
  name,
  provinces,
  isActive,
});

describe("shopSettingsSchema", () => {
  it("menerima batas 15 dan 1440 menit", () => {
    expect(shopSettingsSchema.safeParse({ shopEnabled: true, paymentWindowMin: 15 }).success).toBe(true);
    expect(shopSettingsSchema.safeParse({ shopEnabled: false, paymentWindowMin: 1440 }).success).toBe(true);
  });

  it.each([
    [14, /minimal 15 menit/],
    [1441, /maksimal 1.440 menit/],
    [60.5, /menit bulat/],
    [Number.NaN, /wajib angka/],
  ])("menolak %s menit", (paymentWindowMin, message) => {
    const result = shopSettingsSchema.safeParse({ shopEnabled: true, paymentWindowMin });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(message);
  });

  it("status toko harus boolean", () => {
    expect(shopSettingsSchema.safeParse({ shopEnabled: "true", paymentWindowMin: 60 }).success).toBe(false);
  });
});

describe("parseRupiahInput", () => {
  it.each([
    ["25000", 25000],
    ["25.000", 25000],
    [" Rp 25.000 ", 25000],
    ["Rp.25.000", 25000],
    ["rp25.000,00", 25000],
    ["1.250.000", 1_250_000],
    ["0", 0],
    [0, 0],
    [25000, 25000],
  ])("%j → %d", (input, expected) => {
    expect(parseRupiahInput(input)).toBe(expected);
  });

  it.each(["", "abc", "25,5", "25.5", "2.50.000", "-5000", "25.000,50", "1e5"])("%j bukan Rupiah bulat", (input) => {
    expect(parseRupiahInput(input)).toBeNull();
  });

  it("angka pecahan ditolak", () => {
    expect(parseRupiahInput(2500.5)).toBeNull();
  });
});

describe("sortProvinceCodes", () => {
  it("unik, urut daftar PROVINCES (barat ke timur), kode tak dikenal dibuang", () => {
    expect(sortProvinceCodes(["PS", "JB", "AC", "JB", "XX"])).toEqual(["AC", "JB", "PS"]);
  });
});

describe("shippingZoneInputSchema", () => {
  const base = { name: "  Jawa   Barat ", feeIdr: "25.000", provinces: ["JT", "JB", "JB"], isActive: true };

  it("merapikan nama, membaca tarif, dan mengurutkan provinsi unik", () => {
    expect(shippingZoneInputSchema.parse(base)).toEqual({
      name: "Jawa Barat",
      feeIdr: 25000,
      provinces: ["JB", "JT"],
      isActive: true,
    });
  });

  it("idempoten: hasil parse diterima lagi (client mengirim hasil resolver)", () => {
    const once = shippingZoneInputSchema.parse(base);
    expect(shippingZoneInputSchema.parse(once)).toEqual(once);
  });

  it("tarif 0 = gratis ongkir", () => {
    expect(shippingZoneInputSchema.parse({ ...base, feeIdr: "0" }).feeIdr).toBe(0);
  });

  function errorOf(overrides: Record<string, unknown>, field: string) {
    const result = shippingZoneInputSchema.safeParse({ ...base, ...overrides });
    expect(result.success).toBe(false);
    return result.error?.issues.find((issue) => issue.path[0] === field)?.message;
  }

  it("menolak tarif kosong, desimal, negatif, dan terlalu besar", () => {
    expect(errorOf({ feeIdr: " " }, "feeIdr")).toMatch(/wajib diisi/);
    expect(errorOf({ feeIdr: "25,5" }, "feeIdr")).toMatch(/Rupiah bulat/);
    expect(errorOf({ feeIdr: -1 }, "feeIdr")).toMatch(/tidak boleh negatif/);
    expect(errorOf({ feeIdr: "100.000.001" }, "feeIdr")).toMatch(/maksimal/);
  });

  it("menolak nama kosong atau terlalu panjang", () => {
    expect(errorOf({ name: "   " }, "name")).toMatch(/wajib diisi/);
    expect(errorOf({ name: "a".repeat(61) }, "name")).toMatch(/maksimal 60/);
  });

  it("menolak provinsi kosong atau tidak dikenal", () => {
    expect(errorOf({ provinces: [] }, "provinces")).toMatch(/minimal satu provinsi/);
    expect(errorOf({ provinces: ["JB", "XX"] }, "provinces")).toMatch(/tidak dikenal/);
  });

  it("ubah zona wajib punya id", () => {
    expect(updateShippingZoneSchema.safeParse(base).success).toBe(false);
    expect(updateShippingZoneSchema.safeParse({ ...base, id: "z1" }).success).toBe(true);
  });
});

describe("zoneConflicts / zoneConflictMessage", () => {
  const zones = [zone("a", "Jawa", ["JB", "JT", "JK"]), zone("b", "Bali & NTB", ["BA", "NB"]), zone("c", "Lama", ["SU"], false)];

  it("zona baru yang memuat provinsi zona aktif lain bentrok; nama provinsi dan zonanya disebut", () => {
    const conflicts = zoneConflicts(zones, zone(NEW_ZONE_ID, "Baru", ["BA", "JB", "AC"]));
    expect(conflicts).toEqual([
      { code: "JB", province: "Jawa Barat", zoneName: "Jawa" },
      { code: "BA", province: "Bali", zoneName: "Bali & NTB" },
    ]);
    expect(zoneConflictMessage(conflicts)).toBe(
      'Provinsi Jawa Barat sudah ada di zona aktif "Jawa"; Bali sudah ada di zona aktif "Bali & NTB". ' +
        "Satu provinsi hanya boleh ada di satu zona aktif.",
    );
  });

  it("beberapa provinsi di zona yang sama digabung", () => {
    const conflicts = zoneConflicts(zones, zone(NEW_ZONE_ID, "Baru", ["JK", "JB", "JT"]));
    // Urutan daftar PROVINCES: DKI Jakarta sebelum Jawa Barat.
    expect(zoneConflictMessage(conflicts)).toMatch(/^Provinsi DKI Jakarta, Jawa Barat, dan Jawa Tengah sudah ada/);
  });

  it("zona nonaktif tidak pernah bentrok, dan zona nonaktif lain bukan pemilik", () => {
    expect(zoneConflicts(zones, zone(NEW_ZONE_ID, "Baru", ["JB"], false))).toEqual([]);
    expect(zoneConflicts(zones, zone(NEW_ZONE_ID, "Baru", ["SU"]))).toEqual([]);
  });

  it("mengubah zona sendiri tidak bentrok dengan versi lamanya", () => {
    expect(zoneConflicts(zones, zone("a", "Jawa", ["JB", "JT", "JK", "BT"]))).toEqual([]);
  });

  it("bentrok lama antarzona lain tidak menghalangi zona yang tidak terkait", () => {
    const legacy = [...zones, zone("d", "Dobel", ["JB"])];
    expect(zoneConflicts(legacy, zone("b", "Bali & NTB", ["BA", "NB", "NT"]))).toEqual([]);
  });
});

describe("uncoveredProvinces / provinceOwners", () => {
  it("tanpa zona aktif: semua 38 provinsi belum tercakup", () => {
    expect(uncoveredProvinces([])).toHaveLength(PROVINCES.length);
    expect(uncoveredProvinces([zone("a", "Semua", PROVINCES.map((p) => p.code), false)])).toHaveLength(38);
  });

  it("hanya zona aktif yang mencakup; urutan mengikuti PROVINCES", () => {
    const all = PROVINCES.map((p) => p.code).filter((code) => code !== "PA" && code !== "AC");
    expect(uncoveredProvinces([zone("a", "Hampir semua", all), zone("b", "Aceh", ["AC"], false)])).toEqual([
      { code: "AC", name: "Aceh" },
      { code: "PA", name: "Papua" },
    ]);
  });

  it("pemilik provinsi: zona aktif selain yang sedang diubah", () => {
    const owners = provinceOwners([zone("a", "Jawa", ["JB"]), zone("b", "Bali", ["BA"]), zone("c", "Lama", ["SU"], false)], "b");
    expect([...owners]).toEqual([["JB", "Jawa"]]);
  });
});

describe("format dan tab", () => {
  it("feeInputValue memakai titik ribuan", () => {
    expect(feeInputValue(0)).toBe("0");
    expect(feeInputValue(25000)).toBe("25.000");
    expect(feeInputValue(1_250_000)).toBe("1.250.000");
    expect(parseRupiahInput(feeInputValue(1_250_000))).toBe(1_250_000);
  });

  it.each([
    [15, "15 menit"],
    [60, "1 jam"],
    [90, "1 jam 30 menit"],
    [1440, "24 jam"],
    [Number.NaN, ""],
  ])("formatMinutes(%s) = %j", (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text);
  });

  it.each([
    ["https://galeri.example.id/api/pembayaran/midtrans", true],
    ["http://galeri.example.id/api/pembayaran/midtrans", false],
    ["http://localhost:3000/api/pembayaran/midtrans", false],
    ["https://localhost/api", false],
    ["https://192.168.1.5/api", false],
    ["bukan url", false],
  ])("isPublicHttpsUrl(%j) = %s", (url, expected) => {
    expect(isPublicHttpsUrl(url)).toBe(expected);
  });

  it("parseSettingsTab: tab dikenal, selain itu tab pertama", () => {
    expect(parseSettingsTab("toko")).toBe("toko");
    expect(parseSettingsTab(["ai", "toko"])).toBe("ai");
    expect(parseSettingsTab("tidak-ada")).toBe(DEFAULT_SETTINGS_TAB);
    expect(parseSettingsTab(undefined)).toBe("pilar");
  });
});

describe("halaman hukum (syarat menyalakan toko)", () => {
  const pages = [
    { label: "Syarat & Ketentuan", placeholders: 3 },
    { label: "Kebijakan Privasi", placeholders: 0 },
    { label: "Pengembalian", placeholders: 1 },
  ];

  it("status per halaman", () => {
    expect(legalPageStatus(0)).toBe("Siap");
    expect(legalPageStatus(2)).toBe("2 isian belum diisi");
  });

  it("hanya halaman dengan penanda yang dianggap belum lengkap", () => {
    expect(incompleteLegalPages(pages).map((p) => p.label)).toEqual(["Syarat & Ketentuan", "Pengembalian"]);
    expect(incompleteLegalPages(pages.map((p) => ({ ...p, placeholders: 0 })))).toEqual([]);
  });

  it("pesan penolakan menyebut halaman dan jumlah isiannya", () => {
    expect(legalNotReadyMessage(pages)).toBe(
      "Toko belum bisa diaktifkan: halaman hukum masih berisi penanda [ISI: …] yang belum diisi, yaitu " +
        "Syarat & Ketentuan (3 isian) dan Pengembalian (1 isian). Lengkapi dulu (lihat Pratinjau di bagian " +
        "Halaman hukum), lalu aktifkan lagi.",
    );
  });
});
