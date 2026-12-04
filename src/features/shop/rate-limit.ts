import "server-only";
import { createHash } from "node:crypto";
import { ipGroup } from "@/features/auth/lockout";
import { db } from "@/lib/db";

// Pembatasan laju checkout per IP (S3). Yang disimpan hanya sha256 kelompok IP (IPv6 per /64), bukan IP.

export const CHECKOUT_MAX_ATTEMPTS = 10;
export const CHECKOUT_WINDOW_MS = 15 * 60_000;
/** Batas harian per kelompok IP: menahan penyalahgunaan (menahan stok, email massal) yang menyebar dalam sehari. */
export const CHECKOUT_MAX_PER_DAY = 30;
const DAY_MS = 86_400_000;

export function checkoutRateKey(ip: string): string {
  return createHash("sha256").update(`checkout:${ipGroup(ip)}`).digest("hex");
}

/**
 * Catat satu percobaan lalu hitung percobaan dalam jendela (termasuk yang sedang berjalan bersamaan,
 * karena setiap request menulis dulu baru membaca). Lebih dari batas → false.
 */
export async function takeCheckoutAttempt(ip: string, now = new Date()): Promise<boolean> {
  const key = checkoutRateKey(ip);
  await db.checkoutAttempt.create({ data: { key, createdAt: now } });
  const [count, daily] = await Promise.all([
    db.checkoutAttempt.count({ where: { key, createdAt: { gt: new Date(now.getTime() - CHECKOUT_WINDOW_MS) } } }),
    db.checkoutAttempt.count({ where: { key, createdAt: { gt: new Date(now.getTime() - DAY_MS) } } }),
  ]);
  // Bersihkan catatan > 1 hari sesekali (murah, tanpa cron).
  if (Math.random() < 0.05) {
    await db.checkoutAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - DAY_MS) } } });
  }
  return count <= CHECKOUT_MAX_ATTEMPTS && daily <= CHECKOUT_MAX_PER_DAY;
}
