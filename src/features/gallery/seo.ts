// Data terstruktur schema.org untuk Galeri (fungsi murni). Karya yang bisa dibeli (Fase 8, S14) juga
// bertipe Product dengan satu Offer.

import { galleryCopy } from "./copy";
import type { GalleryArtworkDetail } from "./dto";

type QuantitativeValue = { "@type": "QuantitativeValue"; value: number; unitCode: "CMT" };

export type OfferJsonLd = {
  "@type": "Offer";
  url: string;
  /** Rupiah bulat (S11). */
  price: number;
  priceCurrency: "IDR";
  availability: "https://schema.org/InStock";
  itemCondition: "https://schema.org/NewCondition";
  seller: { "@type": "Organization"; name: string };
};

export type VisualArtworkJsonLd = {
  "@context": "https://schema.org";
  /** Karya yang bisa dibeli = satu entitas bertipe ganda (karya seni sekaligus produk), bukan dua node. */
  "@type": "VisualArtwork" | ["VisualArtwork", "Product"];
  name: string;
  url: string;
  image?: string[];
  description?: string;
  artform?: string;
  artMedium?: string;
  dateCreated?: string;
  datePublished?: string;
  dateModified: string;
  width?: QuantitativeValue;
  height?: QuantitativeValue;
  depth?: QuantitativeValue;
  creator: { "@type": "Person"; name: string; url?: string };
  inLanguage: "id-ID";
  /** Hanya untuk karya yang bisa dibeli. */
  offers?: OfferJsonLd;
};

function centimeters(value: number | null): QuantitativeValue | undefined {
  return value !== null && value > 0 ? { "@type": "QuantitativeValue", value, unitCode: "CMT" } : undefined;
}

function text(value: string | null | undefined): string | undefined {
  const clean = value?.trim();
  return clean ? clean : undefined;
}

/**
 * Offer untuk karya yang bisa dibeli (S1 sudah dihitung server di `buyable`), atau undefined. Harga
 * diambil dari DTO publik (`priceIdr` null jika disembunyikan), jadi harga tersembunyi tidak mungkin
 * ikut; syarat ganda di sini menjaga seandainya `buyable` dan harga tidak konsisten.
 */
export function artworkOffer(artwork: GalleryArtworkDetail, url: string, sellerName: string): OfferJsonLd | undefined {
  if (!artwork.buyable || artwork.availability !== "AVAILABLE") return undefined;
  if (artwork.priceIdr === null || !Number.isInteger(artwork.priceIdr) || artwork.priceIdr <= 0) return undefined;
  return {
    "@type": "Offer",
    url,
    price: artwork.priceIdr,
    priceCurrency: "IDR",
    availability: "https://schema.org/InStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: sellerName },
  };
}

/**
 * JSON-LD untuk halaman detail: `VisualArtwork`, ditambah `Product` + `offers` jika karya bisa dibeli.
 * Semua URL harus absolut. Hanya memakai field DTO publik, jadi harga tersembunyi tidak mungkin ikut.
 * `seller` = nama situs (default: nama `creator`, yang memang nama situs).
 */
export function artworkJsonLd(input: {
  artwork: GalleryArtworkDetail;
  url: string;
  imageUrls: string[];
  creator: { name: string; url?: string };
  seller?: { name: string };
}): VisualArtworkJsonLd {
  const { artwork } = input;
  const offers = artworkOffer(artwork, input.url, input.seller?.name ?? input.creator.name);
  return {
    "@context": "https://schema.org",
    "@type": offers ? ["VisualArtwork", "Product"] : "VisualArtwork",
    name: artwork.title,
    url: input.url,
    image: input.imageUrls.length > 0 ? input.imageUrls : undefined,
    description: text(artwork.summary) ?? text(artwork.description),
    artform: artwork.medium ? galleryCopy.medium[artwork.medium] : undefined,
    artMedium: text(artwork.materials),
    dateCreated: artwork.year ? String(artwork.year) : undefined,
    datePublished: artwork.publishedAt?.toISOString(),
    dateModified: artwork.updatedAt.toISOString(),
    width: centimeters(artwork.widthCm),
    height: centimeters(artwork.heightCm),
    depth: centimeters(artwork.depthCm),
    creator: { "@type": "Person", name: input.creator.name, url: input.creator.url },
    inLanguage: "id-ID",
    offers,
  };
}

/**
 * Isi `<script type="application/ld+json">`. `<` di-escape supaya teks seperti `</script>` di judul
 * atau cerita tidak bisa menutup tag skrip (XSS). Field undefined dibuang oleh JSON.stringify.
 */
export function serializeJsonLd(data: object): string {
  // U+2028/U+2029 (pemisah baris) juga di-escape, seperti serialize-javascript.
  return JSON.stringify(data).replace(/[<\u2028\u2029]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);
}
