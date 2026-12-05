// Integrasi Fase 8 langkah 10: ketersediaan karya di Studio ikut pesanan aktif (tidak bisa diubah manual,
// tidak bisa dihapus), form basi tidak menimpa reservasi pembeli, dan pesanan terkait tampil di detail karya.

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Availability } from "@prisma/client";
import { db, resetDatabase } from "@/test/db";
import { generateStorageKey, saveFile } from "@/lib/storage";
import { createOrder } from "@/features/shop/orders";
import { cancelUnpaidOrder } from "@/features/shop/transitions";
import { deleteArtwork, updateArtwork } from "./actions";
import { getArtworkOrders } from "./queries";
import type { ArtworkDetailFormValues } from "./schema";

vi.mock("@/features/auth/dal", () => ({
  requireAdmin: vi.fn(async () => ({ sessionId: "s", user: { id: "u", email: "a@b.c" } })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(async () => {
  await resetDatabase();
  process.env.PAYMENT_MOCK = "1";
});

async function artwork(availability: Availability = "AVAILABLE") {
  const key = generateStorageKey("webp");
  await saveFile(key, new Uint8Array([1, 2, 3]));
  return db.artwork.create({
    data: {
      slug: "naga",
      title: "Naga",
      medium: "CLAY",
      year: 2026,
      visibility: "PUBLISHED",
      publishedAt: new Date(),
      availability,
      priceIdr: 1_500_000,
      showPrice: true,
      images: { create: { storageKey: key, width: 800, height: 1000, alt: "foto", isCover: true } },
    },
  });
}

async function order(): Promise<{ id: string; code: string }> {
  await db.setting.create({ data: { id: "default", shopEnabled: true } });
  await db.shippingZone.create({ data: { name: "Jawa", provinces: ["JB"], feeIdr: 0, order: 0 } });
  const result = await createOrder(
    {
      name: "Budi",
      email: "budi@contoh.id",
      phone: "081234567890",
      address: "Jl. Melati 5",
      province: "JB",
      city: "Bandung",
      district: "Coblong",
      postalCode: "40132",
      items: ["naga"],
      agreeTerms: true,
    },
    { ip: "203.0.113.1" },
  );
  if (!result.ok) throw new Error(result.error);
  return db.order.findFirstOrThrow({ select: { id: true, code: true } });
}

async function form(id: string, patch: Partial<ArtworkDetailFormValues> = {}): Promise<ArtworkDetailFormValues> {
  const a = await db.artwork.findUniqueOrThrow({ where: { id } });
  return {
    title: a.title,
    autoSlug: false,
    slug: a.slug,
    summary: "",
    description: "",
    medium: a.medium,
    year: String(a.year),
    widthCm: "",
    heightCm: "",
    depthCm: "",
    materials: "",
    weightGram: "",
    projectId: null,
    availability: a.availability,
    priceIdr: String(a.priceIdr),
    showPrice: a.showPrice,
    isFeatured: false,
    featuredOrder: "",
    ...patch,
  };
}

const availabilityOf = async (id: string) => (await db.artwork.findUniqueOrThrow({ where: { id } })).availability;

describe("ketersediaan ikut pesanan aktif", () => {
  it("form basi (dimuat saat Tersedia) tidak menimpa reservasi; perubahan lain tetap tersimpan", async () => {
    const a = await artwork();
    const stale = await form(a.id, { summary: "Ringkasan baru" });
    await order();
    expect(await availabilityOf(a.id)).toBe("RESERVED");

    const result = await updateArtwork(a.id, stale, "AVAILABLE");
    expect(result.ok).toBe(true);
    const after = await db.artwork.findUniqueOrThrow({ where: { id: a.id } });
    expect(after).toMatchObject({ availability: "RESERVED", summary: "Ringkasan baru" });
  });

  it("mengubah ketersediaan manual saat ada pesanan aktif ditolak, tanpa menyimpan apa pun", async () => {
    const a = await artwork();
    const { code } = await order();
    const result = await updateArtwork(a.id, await form(a.id, { availability: "AVAILABLE", summary: "x" }), "RESERVED");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain(code);
    expect(result.fieldErrors?.availability?.[0]).toContain(code);
    expect(await db.artwork.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ availability: "RESERVED", summary: null });
  });

  it("tanpa pesanan: ubah manual boleh, tapi gagal jika nilainya berubah sejak form dimuat", async () => {
    const a = await artwork();
    expect((await updateArtwork(a.id, await form(a.id, { availability: "SOLD" }), "AVAILABLE")).ok).toBe(true);
    expect(await availabilityOf(a.id)).toBe("SOLD");

    // Form dimuat saat Tersedia, sementara itu sudah jadi Terjual: perubahan ke Dipesan ditolak.
    const result = await updateArtwork(a.id, await form(a.id, { availability: "RESERVED" }), "AVAILABLE");
    expect(result).toMatchObject({ ok: false });
    expect(await availabilityOf(a.id)).toBe("SOLD");

    // Pemanggil lama tanpa nilai awal: dibandingkan dengan nilai di database.
    expect((await updateArtwork(a.id, await form(a.id, { availability: "AVAILABLE" }))).ok).toBe(true);
    expect(await availabilityOf(a.id)).toBe("AVAILABLE");
  });

  it("karya di pesanan aktif tidak bisa dihapus; setelah dibatalkan boleh, dan pesanan tetap utuh", async () => {
    const a = await artwork();
    const placed = await order();
    const blocked = await deleteArtwork(a.id);
    expect(blocked).toMatchObject({ ok: false });
    if (!blocked.ok) expect(blocked.error).toContain(placed.code);

    expect(await getArtworkOrders(a.id)).toEqual([
      expect.objectContaining({ id: placed.id, code: placed.code, status: "PENDING_PAYMENT", buyerName: "Budi", priceIdr: 1_500_000 }),
    ]);

    await cancelUnpaidOrder(placed.id, { actor: "admin", notify: false });
    expect(await availabilityOf(a.id)).toBe("AVAILABLE");
    expect((await deleteArtwork(a.id)).ok).toBe(true);
    const item = await db.orderItem.findFirstOrThrow();
    expect(item).toMatchObject({ artworkId: null, title: "Naga", slug: "naga", priceIdr: 1_500_000 });
    expect(item.imageKey).not.toBeNull();
  });
});
