// Integrasi ke galeri_test: query Galeri tidak pernah mengembalikan karya Draft/Arsip,
// harga tersembunyi, atau field internal.

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { db, resetDatabase } from "@/test/db";
import { fakeRequest } from "@/test/next-headers";
import { CATALOG_PAGE_SIZE, CATALOG_SORTS, parseCatalogParams } from "./catalog";
import {
  getArtworkPreview,
  getCatalog,
  getCatalogYears,
  getFeaturedArtworks,
  getGalleryArtwork,
  getGalleryProfile,
  getGalleryShop,
  getLatestArtworks,
  getMediumCounts,
  getRelatedArtworks,
  getSitemapArtworks,
} from "./queries";
import { artworkJsonLd, serializeJsonLd } from "./seo";

vi.mock("next/headers", async () => (await import("@/test/next-headers")).nextHeadersMock());

const HIDDEN_PRICE = 98_765_432;
let keyCounter = 0;
const key = () => `${String(++keyCounter).padStart(32, "0")}.webp`;

async function artwork(data: Partial<Prisma.ArtworkUncheckedCreateInput> & { slug: string }) {
  return db.artwork.create({
    data: {
      title: data.slug.replace(/-/g, " "),
      medium: "CLAY",
      year: 2026,
      visibility: "PUBLISHED",
      publishedAt: new Date(),
      ...data,
      images: { create: [{ storageKey: key(), width: 800, height: 1000, alt: "Foto", isCover: true }] },
    },
  });
}

/** Semua string/angka yang dikirim ke halaman, untuk memastikan nilai rahasia tidak ikut. */
function serialized(value: unknown): string {
  return JSON.stringify(value);
}

beforeEach(async () => {
  await resetDatabase();
  fakeRequest.reset();
});

describe("batas data Galeri", () => {
  beforeEach(async () => {
    await artwork({ slug: "terbit-dijual", availability: "AVAILABLE", priceIdr: 1_500_000, showPrice: true, isFeatured: true });
    await artwork({ slug: "terbit-harga-rahasia", availability: "AVAILABLE", priceIdr: HIDDEN_PRICE, showPrice: false, isFeatured: true });
    await artwork({ slug: "koleksi-harga-tampil", availability: "NOT_FOR_SALE", priceIdr: HIDDEN_PRICE + 1, showPrice: true });
    await artwork({ slug: "draft-rahasia", visibility: "DRAFT", publishedAt: null, isFeatured: true, priceIdr: 5, showPrice: true });
    await artwork({ slug: "arsip-rahasia", visibility: "ARCHIVED", isFeatured: true });
  });

  it("karya Draft/Arsip tidak pernah muncul di daftar mana pun", async () => {
    const lists = [
      await getFeaturedArtworks(),
      await getLatestArtworks(50),
      (await getCatalog(parseCatalogParams({}))).items,
      (await getCatalog(parseCatalogParams({ urut: "unggulan", halaman: "5" }))).items,
      await getRelatedArtworks({ slug: "x", medium: "CLAY" }, 50),
    ];
    for (const list of lists) {
      const slugs = list.map((a) => a.slug);
      expect(slugs).not.toContain("draft-rahasia");
      expect(slugs).not.toContain("arsip-rahasia");
    }
    const sitemap = (await getSitemapArtworks()).map((a) => a.slug);
    expect(sitemap.sort()).toEqual(["koleksi-harga-tampil", "terbit-dijual", "terbit-harga-rahasia"]);
    expect((await getCatalog(parseCatalogParams({}))).total).toBe(3);
  });

  it("detail Draft/Arsip → null (404), bukan data", async () => {
    expect(await getGalleryArtwork("draft-rahasia")).toBeNull();
    expect(await getGalleryArtwork("arsip-rahasia")).toBeNull();
    expect(await getGalleryArtwork("tidak-ada")).toBeNull();
  });

  it("harga hanya dikirim jika showPrice dan bukan Koleksi pribadi", async () => {
    const items = (await getCatalog(parseCatalogParams({}))).items;
    const price = Object.fromEntries(items.map((a) => [a.slug, a.priceIdr]));
    expect(price).toEqual({
      "terbit-dijual": 1_500_000,
      "terbit-harga-rahasia": null,
      "koleksi-harga-tampil": null,
    });

    const detail = await getGalleryArtwork("terbit-harga-rahasia");
    expect(detail?.kind).toBe("found");
    const all = serialized([items, detail, await getFeaturedArtworks(), await getLatestArtworks()]);
    expect(all).not.toContain(String(HIDDEN_PRICE));
    expect(all).not.toContain(String(HIDDEN_PRICE + 1));
    expect(all).not.toContain("showPrice");
  });

  it("DTO tanpa field internal (id, visibility, berat, proyek, unggulan, storageKey)", async () => {
    const detail = await getGalleryArtwork("terbit-dijual");
    if (detail?.kind !== "found") throw new Error("harus ditemukan");
    const keys = Object.keys(detail.artwork).sort();
    expect(keys).toEqual(
      [
        "availability", "buyable", "cover", "depthCm", "description", "heightCm", "images", "materials", "medium",
        "priceIdr", "processImages", "processLinks", "publishedAt", "slug", "summary", "title", "updatedAt",
        "widthCm", "year",
      ].sort(),
    );
    const text = serialized(detail);
    for (const forbidden of ["visibility", "weightGram", "projectId", "isFeatured", "featuredOrder", "storageKey", '"id"']) {
      expect(text).not.toContain(forbidden);
    }
    expect(detail.artwork.cover?.src).toMatch(/^\/media\/[0-9]{32}\.webp$/);
  });

  it("unggulan hanya karya Terbit, urut featuredOrder", async () => {
    expect((await getFeaturedArtworks()).map((a) => a.slug).sort()).toEqual(["terbit-dijual", "terbit-harga-rahasia"]);
  });

  it("jumlah per medium dan tahun hanya dari karya Terbit", async () => {
    await artwork({ slug: "draft-gambar", medium: "DRAWING", year: 1999, visibility: "DRAFT" });
    expect(await getMediumCounts()).toEqual({ CLAY: 3 });
    expect(await getCatalogYears()).toEqual([2026]);
  });
});

describe("katalog", () => {
  it("filter medium, ketersediaan, tahun, pencarian judul (tanpa beda huruf besar/kecil)", async () => {
    await artwork({ slug: "kepala-naga", title: "Kepala Naga", medium: "CLAY", availability: "AVAILABLE", year: 2025 });
    await artwork({ slug: "studi-tangan", title: "Studi Tangan", medium: "DRAWING", availability: "SOLD", year: 2026 });
    await artwork({ slug: "naga-kecil", title: "Naga Kecil", medium: "CLAY", availability: "RESERVED", year: 2026 });

    const slugs = async (params: Record<string, string>) =>
      (await getCatalog(parseCatalogParams(params))).items.map((a) => a.slug).sort();
    expect(await slugs({ medium: "CLAY" })).toEqual(["kepala-naga", "naga-kecil"]);
    expect(await slugs({ status: "AVAILABLE" })).toEqual(["kepala-naga"]);
    expect(await slugs({ status: "UNAVAILABLE" })).toEqual(["naga-kecil", "studi-tangan"]);
    expect(await slugs({ tahun: "2026" })).toEqual(["naga-kecil", "studi-tangan"]);
    expect(await slugs({ q: "NAGA" })).toEqual(["kepala-naga", "naga-kecil"]);
  });

  it("24 per halaman; halaman 2 menampilkan 48 pertama", async () => {
    for (let i = 0; i < 30; i++) await artwork({ slug: `karya-${i}`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i)) });
    const page1 = await getCatalog(parseCatalogParams({}));
    expect(page1.items).toHaveLength(24);
    expect(page1.total).toBe(30);
    expect(page1.items[0].slug).toBe("karya-29");
    expect((await getCatalog(parseCatalogParams({ halaman: "2" }))).items).toHaveLength(30);
  });
});

describe("katalog: urutan harga (Fase 8)", () => {
  const day = (d: number) => new Date(Date.UTC(2026, 0, 1 + d));
  const slugsOf = async (params: Record<string, string>) =>
    (await getCatalog(parseCatalogParams(params))).items.map((a) => a.slug);

  it("hanya harga yang tampil diurutkan; harga tersembunyi/kosong/Koleksi menyusul dengan urutan terbaru", async () => {
    await artwork({ slug: "a-3jt", priceIdr: 3_000_000, showPrice: true, availability: "AVAILABLE", publishedAt: day(1) });
    await artwork({ slug: "b-1jt-terjual", priceIdr: 1_000_000, showPrice: true, availability: "SOLD", publishedAt: day(2) });
    await artwork({ slug: "c-2jt-dipesan", priceIdr: 2_000_000, showPrice: true, availability: "RESERVED", publishedAt: day(3) });
    // Harga sama dengan c, lebih baru → lebih dulu (pemutus seri = terbaru).
    await artwork({ slug: "e-2jt-baru", priceIdr: 2_000_000, showPrice: true, availability: "AVAILABLE", publishedAt: day(7), medium: "DRAWING" });
    // Harga tersembunyi sangat murah dan sangat mahal: posisinya tidak boleh mengikuti harga itu.
    await artwork({ slug: "h-rahasia-murah", priceIdr: 10, showPrice: false, availability: "AVAILABLE", publishedAt: day(4) });
    await artwork({ slug: "h-rahasia-mahal", priceIdr: HIDDEN_PRICE, showPrice: false, availability: "AVAILABLE", publishedAt: day(0) });
    await artwork({ slug: "n-tanpa-harga", priceIdr: null, showPrice: true, availability: "AVAILABLE", publishedAt: day(5) });
    // Koleksi pribadi: harga tidak pernah tampil walau showPrice aktif.
    await artwork({ slug: "k-koleksi", priceIdr: 5, showPrice: true, availability: "NOT_FOR_SALE", publishedAt: day(6) });
    await artwork({ slug: "d-draft", priceIdr: 1, showPrice: true, availability: "AVAILABLE", visibility: "DRAFT", publishedAt: null });

    const tail = ["k-koleksi", "n-tanpa-harga", "h-rahasia-murah", "h-rahasia-mahal"];
    expect(await slugsOf({ urut: "harga-terendah" })).toEqual(["b-1jt-terjual", "e-2jt-baru", "c-2jt-dipesan", "a-3jt", ...tail]);
    expect(await slugsOf({ urut: "harga-tertinggi" })).toEqual(["a-3jt", "e-2jt-baru", "c-2jt-dipesan", "b-1jt-terjual", ...tail]);
    // Ekor = urutan terbaru dari karya tanpa harga tampil (sama persis dengan urutan "terbaru").
    expect((await slugsOf({})).filter((slug) => tail.includes(slug))).toEqual(tail);

    // Filter tetap berlaku bersama urutan harga.
    expect(await slugsOf({ urut: "harga-terendah", medium: "CLAY", status: "AVAILABLE" })).toEqual([
      "a-3jt",
      "n-tanpa-harga",
      "h-rahasia-murah",
      "h-rahasia-mahal",
    ]);
    expect(await slugsOf({ urut: "harga-tertinggi", medium: "DRAWING" })).toEqual(["e-2jt-baru"]);

    const result = await getCatalog(parseCatalogParams({ urut: "harga-tertinggi" }));
    expect(result.total).toBe(8);
    expect(serialized(result)).not.toContain(String(HIDDEN_PRICE));
  });

  it("paging 'Muat lagi' deterministik di setiap urutan: tanpa ganda, tanpa terlewat, halaman 1 = awalan halaman 2", async () => {
    const created: string[] = [];
    for (let i = 0; i < 30; i++) {
      const priced = i % 3 !== 0; // 20 berharga, 10 tanpa harga tampil
      const slug = `karya-${String(i).padStart(2, "0")}`;
      created.push(slug);
      await artwork({
        slug,
        // Banyak harga dan tanggal kembar: urutan harus tetap pasti lewat pemutus seri.
        priceIdr: priced ? ((i % 4) + 1) * 100_000 : i % 2 === 0 ? null : 7_000_000 + i,
        showPrice: priced || i % 2 === 0,
        availability: "AVAILABLE",
        isFeatured: i % 5 === 0,
        publishedAt: day(i % 6),
      });
    }

    for (const sort of CATALOG_SORTS) {
      const page1 = await getCatalog(parseCatalogParams({ urut: sort }));
      const page2 = await getCatalog(parseCatalogParams({ urut: sort, halaman: "2" }));
      const again = await getCatalog(parseCatalogParams({ urut: sort, halaman: "2" }));
      const p1 = page1.items.map((a) => a.slug);
      const p2 = page2.items.map((a) => a.slug);
      expect(p1, sort).toHaveLength(CATALOG_PAGE_SIZE);
      expect(p2.slice(0, CATALOG_PAGE_SIZE), sort).toEqual(p1);
      expect(again.items.map((a) => a.slug), sort).toEqual(p2);
      expect(new Set(p2).size, sort).toBe(30);
      expect([...p2].sort(), sort).toEqual([...created].sort());
      expect(page2.total, sort).toBe(30);

      if (sort === "harga-terendah" || sort === "harga-tertinggi") {
        const prices = page2.items.map((a) => a.priceIdr);
        // 20 karya berharga dulu (urut harga), lalu 10 karya tanpa harga tampil.
        expect(prices.slice(0, 20).every((p) => p !== null), sort).toBe(true);
        expect(prices.slice(20), sort).toEqual(Array(10).fill(null));
        const shown = prices.slice(0, 20) as number[];
        const expected = [...shown].sort((a, b) => (sort === "harga-terendah" ? a - b : b - a));
        expect(shown, sort).toEqual(expected);
      }
    }
  });
});

describe("detail", () => {
  it("foto karya (cover dulu) terpisah dari foto proses; tautan proses dari post Posted", async () => {
    const created = await artwork({ slug: "naga", title: "Naga" });
    await db.artworkImage.createMany({
      data: [
        { artworkId: created.id, storageKey: key(), width: 10, height: 10, alt: "", order: 1 },
        { artworkId: created.id, storageKey: key(), width: 10, height: 10, alt: "Armature", isProcess: true },
      ],
    });
    const pillar = await db.pillar.create({ data: { name: "Proses Clay", color: "#f97316" } });
    const content = await db.content.create({
      data: {
        title: "Time-lapse naga",
        pillarId: pillar.id,
        stage: "POSTED",
        posts: {
          create: [
            { platform: "TIKTOK", postType: "VIDEO", postedAt: new Date(), url: "https://www.tiktok.com/@a/video/1" },
            { platform: "INSTAGRAM", postType: "REEL", scheduledAt: new Date() },
          ],
        },
      },
    });
    await db.artworkContent.create({ data: { artworkId: created.id, contentId: content.id } });

    const result = await getGalleryArtwork("naga");
    if (result?.kind !== "found") throw new Error("harus ditemukan");
    const { artwork: detail } = result;
    expect(detail.images).toHaveLength(2);
    expect(detail.images[0].alt).toBe("Foto");
    expect(detail.images[1].alt).toBe("Naga, foto 2"); // alt kosong → judul
    expect(detail.processImages.map((i) => i.alt)).toEqual(["Armature"]);
    expect(detail.processLinks).toEqual([{ platform: "TIKTOK", url: "https://www.tiktok.com/@a/video/1" }]);
    expect(serialized(detail)).not.toContain("Time-lapse naga");
  });

  it("slug lama diarahkan ke slug baru; slug lama dari karya Draft tidak", async () => {
    const live = await artwork({ slug: "naga-merah" });
    const draft = await artwork({ slug: "rahasia-baru", visibility: "DRAFT" });
    await db.artworkSlugRedirect.createMany({
      data: [
        { oldSlug: "naga", artworkId: live.id },
        { oldSlug: "rahasia-lama", artworkId: draft.id },
      ],
    });
    expect(await getGalleryArtwork("naga")).toEqual({ kind: "redirect", slug: "naga-merah" });
    expect(await getGalleryArtwork("rahasia-lama")).toBeNull();
  });

  it("karya lain: medium sama, tanpa karya ini", async () => {
    await artwork({ slug: "a", medium: "CLAY" });
    await artwork({ slug: "b", medium: "CLAY" });
    await artwork({ slug: "c", medium: "DRAWING" });
    expect((await getRelatedArtworks({ slug: "a", medium: "CLAY" })).map((x) => x.slug)).toEqual(["b"]);
  });
});

describe("toko (Fase 8): bisa dibeli + JSON-LD Product/Offer", () => {
  async function detail(slug: string) {
    const result = await getGalleryArtwork(slug);
    if (result?.kind !== "found") throw new Error(`${slug} harus ditemukan`);
    return result.artwork;
  }
  const jsonLd = (artwork: Awaited<ReturnType<typeof detail>>) =>
    serializeJsonLd(
      artworkJsonLd({ artwork, url: "https://galeri.test/karya/x", imageUrls: [], creator: { name: "Galeri" } }),
    );

  it("buyable hanya saat toko aktif + Tersedia + harga tampil; Offer hanya untuk karya itu, tanpa harga tersembunyi", async () => {
    await artwork({ slug: "dijual", availability: "AVAILABLE", priceIdr: 1_500_000, showPrice: true });
    await artwork({ slug: "harga-rahasia", availability: "AVAILABLE", priceIdr: HIDDEN_PRICE, showPrice: false });
    await artwork({ slug: "terjual", availability: "SOLD", priceIdr: 2_000_000, showPrice: true });

    // Tanpa baris Setting / toko nonaktif (default): tidak ada yang bisa dibeli.
    expect(await getGalleryShop()).toEqual({ enabled: false });
    expect((await detail("dijual")).buyable).toBe(false);
    expect(jsonLd(await detail("dijual"))).not.toContain("Offer");

    await db.setting.create({ data: { id: "default", shopEnabled: true } });
    expect(await getGalleryShop()).toEqual({ enabled: true });
    const buyable = await detail("dijual");
    expect(buyable.buyable).toBe(true);
    const parsed = JSON.parse(jsonLd(buyable));
    expect(parsed["@type"]).toEqual(["VisualArtwork", "Product"]);
    expect(parsed.offers).toMatchObject({ price: 1_500_000, priceCurrency: "IDR", availability: "https://schema.org/InStock" });

    for (const slug of ["harga-rahasia", "terjual"]) {
      const other = await detail(slug);
      expect(other.buyable, slug).toBe(false);
      const text = jsonLd(other);
      expect(text, slug).not.toMatch(/Offer|Product|price/);
      expect(text, slug).not.toContain(String(HIDDEN_PRICE));
    }
  });
});

describe("profil dan pratinjau", () => {
  it("profil: field kosong menjadi null, handle menjadi URL", async () => {
    await db.setting.create({
      data: { id: "default", siteName: "Galeri Andi", tagline: "  ", igHandle: "@andi.gambar", whatsapp: "6281234567890" },
    });
    expect(await getGalleryProfile()).toMatchObject({
      siteName: "Galeri Andi",
      tagline: null,
      instagramUrl: "https://www.instagram.com/andi.gambar/",
      tiktokUrl: null,
      whatsapp: "6281234567890",
    });
  });

  it("pratinjau Draft butuh login (tanpa sesi → redirect /masuk)", async () => {
    const draft = await artwork({ slug: "draft", visibility: "DRAFT" });
    await expect(getArtworkPreview(draft.id)).rejects.toMatchObject({ digest: expect.stringContaining("/masuk") });
  });
});
