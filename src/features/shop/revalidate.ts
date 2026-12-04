import "server-only";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { revalidateGallery } from "@/features/gallery/revalidate";
import { routePatterns, routes } from "@/lib/routes";

/** Galeri (ketersediaan karya), halaman status pesanan, dan menu Studio yang memuat pesanan/karya. */
function revalidateAll(): void {
  revalidateGallery();
  revalidatePath(routePatterns.galleryOrder, "page");
  revalidatePath(routes.studio.home);
  revalidatePath(routes.studio.orders);
  revalidatePath(routePatterns.order, "page");
  revalidatePath(routes.studio.artworks);
  revalidatePath(routePatterns.artwork, "page");
}

/**
 * Revalidate setelah status pesanan/karya berubah. Di Server Action dan Route Handler langsung; saat
 * render halaman (kedaluwarsa saat dibaca) Next melarang revalidate, jadi dijadwalkan lewat `after()`.
 */
export function revalidateShop(): void {
  try {
    revalidateAll();
  } catch {
    try {
      after(revalidateAll);
    } catch {
      // Di luar request (skrip/test): tidak ada cache untuk diperbarui.
    }
  }
}

/**
 * Jalankan tugas setelah respons terkirim (email), supaya pembeli tidak menunggu SMTP. Di luar request
 * (test/skrip) tugas dijalankan langsung dan ditunggu.
 */
export async function runAfterResponse(task: () => Promise<void>): Promise<void> {
  try {
    after(task);
  } catch {
    await task();
  }
}
