import { describe, expect, it } from "vitest";
import type { GalleryArtworkDetail } from "./dto";
import { artworkJsonLd, serializeJsonLd } from "./seo";

const base: GalleryArtworkDetail = {
  slug: "kepala-naga",
  title: "Kepala Naga",
  medium: "CLAY",
  year: 2026,
  availability: "AVAILABLE",
  priceIdr: null,
  cover: { src: "/media/a.webp", width: 800, height: 1000, alt: "Kepala naga" },
  summary: "  Naga kecil dari clay  ",
  description: "Cerita panjang",
  widthCm: 12.5,
  heightCm: 20,
  depthCm: null,
  materials: "Clay polimer, akrilik",
  images: [],
  processImages: [],
  processLinks: [],
  publishedAt: new Date("2026-10-01T03:00:00Z"),
  updatedAt: new Date("2026-10-02T03:00:00Z"),
  buyable: false,
};

describe("JSON-LD VisualArtwork", () => {
  it("field publik dari DTO, ukuran dalam cm, field kosong dibuang", () => {
    const data = artworkJsonLd({
      artwork: base,
      url: "https://galeri.test/karya/kepala-naga",
      imageUrls: ["https://galeri.test/media/a.webp"],
      creator: { name: "Galeri Andi", url: "https://galeri.test/tentang" },
    });
    const parsed = JSON.parse(serializeJsonLd(data));
    expect(parsed).toEqual({
      "@context": "https://schema.org",
      "@type": "VisualArtwork",
      name: "Kepala Naga",
      url: "https://galeri.test/karya/kepala-naga",
      image: ["https://galeri.test/media/a.webp"],
      description: "Naga kecil dari clay",
      artform: "Patung clay",
      artMedium: "Clay polimer, akrilik",
      dateCreated: "2026",
      datePublished: "2026-10-01T03:00:00.000Z",
      dateModified: "2026-10-02T03:00:00.000Z",
      width: { "@type": "QuantitativeValue", value: 12.5, unitCode: "CMT" },
      height: { "@type": "QuantitativeValue", value: 20, unitCode: "CMT" },
      creator: { "@type": "Person", name: "Galeri Andi", url: "https://galeri.test/tentang" },
      inLanguage: "id-ID",
    });
  });

  it("tanpa ringkasan → deskripsi; tanpa foto/medium/tahun → field tidak ada", () => {
    const data = artworkJsonLd({
      artwork: { ...base, summary: null, medium: null, year: null, materials: " ", publishedAt: null },
      url: "https://galeri.test/karya/x",
      imageUrls: [],
      creator: { name: "A" },
    });
    const parsed = JSON.parse(serializeJsonLd(data));
    expect(parsed.description).toBe("Cerita panjang");
    for (const key of ["image", "artform", "artMedium", "dateCreated", "datePublished", "depth"]) {
      expect(parsed).not.toHaveProperty(key);
    }
    expect(parsed.creator).toEqual({ "@type": "Person", name: "A" });
  });

  it("karya bisa dibeli → satu entitas VisualArtwork + Product dengan Offer IDR", () => {
    const data = artworkJsonLd({
      artwork: { ...base, priceIdr: 1_500_000, buyable: true },
      url: "https://galeri.test/karya/kepala-naga",
      imageUrls: ["https://galeri.test/media/a.webp"],
      creator: { name: "Galeri Andi", url: "https://galeri.test/tentang" },
      seller: { name: "Galeri Andi" },
    });
    const parsed = JSON.parse(serializeJsonLd(data));
    expect(parsed["@type"]).toEqual(["VisualArtwork", "Product"]);
    // Field Product (name, image, description, url) sama dengan VisualArtwork, tidak diulang.
    expect(parsed).toMatchObject({
      name: "Kepala Naga",
      url: "https://galeri.test/karya/kepala-naga",
      image: ["https://galeri.test/media/a.webp"],
      description: "Naga kecil dari clay",
      artform: "Patung clay",
    });
    expect(parsed.offers).toEqual({
      "@type": "Offer",
      url: "https://galeri.test/karya/kepala-naga",
      price: 1_500_000,
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "Galeri Andi" },
    });
    // Tanpa seller eksplisit → nama situs dari creator.
    const fallback = artworkJsonLd({
      artwork: { ...base, priceIdr: 1_500_000, buyable: true },
      url: "https://galeri.test/karya/kepala-naga",
      imageUrls: [],
      creator: { name: "Galeri Andi" },
    });
    expect(fallback.offers?.seller).toEqual({ "@type": "Organization", name: "Galeri Andi" });
  });

  it("karya tidak bisa dibeli → tanpa Product/Offer, termasuk saat harganya tampil (toko tutup)", () => {
    for (const artwork of [
      { ...base, priceIdr: 1_500_000, buyable: false }, // toko nonaktif: harga tampil, tapi tidak dijual online
      { ...base, priceIdr: null, buyable: false }, // harga atas permintaan
      { ...base, availability: "SOLD" as const, priceIdr: 1_500_000, buyable: false },
    ]) {
      const parsed = JSON.parse(
        serializeJsonLd(artworkJsonLd({ artwork, url: "https://galeri.test/karya/x", imageUrls: [], creator: { name: "A" } })),
      );
      expect(parsed["@type"]).toBe("VisualArtwork");
      expect(parsed).not.toHaveProperty("offers");
    }
  });

  it("data tidak konsisten (buyable tapi harga disembunyikan/0/bukan Tersedia) → tanpa Offer, tanpa harga", () => {
    for (const artwork of [
      { ...base, priceIdr: null, buyable: true },
      { ...base, priceIdr: 0, buyable: true },
      { ...base, availability: "RESERVED" as const, priceIdr: 2_000_000, buyable: true },
    ]) {
      const data = artworkJsonLd({ artwork, url: "https://galeri.test/karya/x", imageUrls: [], creator: { name: "A" } });
      expect(data["@type"]).toBe("VisualArtwork");
      expect(data.offers).toBeUndefined();
      expect(serializeJsonLd(data)).not.toMatch(/price|Offer|Product/);
    }
  });

  it("serializeJsonLd meng-escape < supaya </script> di teks tidak menutup tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>", line: "a\u2028b" });
    expect(out).not.toContain("<");
    expect(out).toContain(String.raw`\u003c/script>`);
    expect(out).toContain(String.raw`a\u2028b`);
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>", line: "a\u2028b" });
  });
});
