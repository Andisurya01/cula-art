import "server-only";
import { randomBytes } from "node:crypto";

// Konfigurasi pembayaran dari environment (S5, S6). SATU-SATUNYA pembaca MIDTRANS_SERVER_KEY.
// Server Key tidak pernah dikirim ke client, ditulis ke log, atau ditampilkan di Studio.

export type PaymentMode = "mock" | "sandbox" | "production";

export type PaymentConfig =
  | { ready: true; mode: PaymentMode; serverKey: string; snapBaseUrl: string; apiBaseUrl: string }
  | { ready: false; reason: string };

const MIDTRANS_URLS = {
  sandbox: { snap: "https://app.sandbox.midtrans.com", api: "https://api.sandbox.midtrans.com" },
  production: { snap: "https://app.midtrans.com", api: "https://api.midtrans.com" },
} as const;

/** Kunci acak per proses untuk menandatangani notifikasi tiruan: tidak bisa dipalsukan dari luar. */
function mockServerKey(): string {
  const store = globalThis as unknown as { __galeriMockPaymentKey?: string };
  store.__galeriMockPaymentKey ??= `mock-${randomBytes(32).toString("hex")}`;
  return store.__galeriMockPaymentKey;
}

/** SITE_URL kosong (default localhost), localhost/127.0.0.1/[::1], atau host `*.localhost`/`*.test`. */
export function isLocalSiteUrl(siteUrl: string | undefined): boolean {
  const raw = siteUrl?.trim();
  if (!raw) return true;
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return (
      host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost") || host.endsWith(".test")
    );
  } catch {
    return false;
  }
}

export function paymentConfig(env: NodeJS.ProcessEnv = process.env): PaymentConfig {
  const isProduction = env.MIDTRANS_IS_PRODUCTION?.trim() === "true";
  const mock = env.PAYMENT_MOCK?.trim() === "1";
  const serverKey = env.MIDTRANS_SERVER_KEY?.trim() ?? "";

  if (mock) {
    // S6: mode uji tidak pernah aktif bersama kunci production, dan hanya di situs lokal: di server publik
    // siapa pun yang memegang tautan status bisa "membayar" lewat halaman bayar tiruan.
    if (isProduction) return { ready: false, reason: "PAYMENT_MOCK diblokir karena MIDTRANS_IS_PRODUCTION=true" };
    if (!isLocalSiteUrl(env.SITE_URL)) return { ready: false, reason: "PAYMENT_MOCK hanya untuk situs lokal (SITE_URL bukan localhost/.test)" };
    return { ready: true, mode: "mock", serverKey: mockServerKey(), snapBaseUrl: "", apiBaseUrl: "" };
  }
  if (!serverKey) return { ready: false, reason: "MIDTRANS_SERVER_KEY belum diisi" };

  // Server Key sandbox berawalan "SB-Mid-server-", production "Mid-server-". Kunci yang tidak cocok
  // dengan mode ditolak, supaya kunci production tidak pernah terpakai saat uji (dan sebaliknya).
  const sandboxKey = serverKey.startsWith("SB-Mid-server-");
  if (isProduction && sandboxKey) return { ready: false, reason: "Kunci sandbox dipakai dengan MIDTRANS_IS_PRODUCTION=true" };
  if (!isProduction && !sandboxKey) {
    return { ready: false, reason: "Kunci bukan sandbox (SB-Mid-server-…), padahal MIDTRANS_IS_PRODUCTION bukan true" };
  }
  const urls = isProduction ? MIDTRANS_URLS.production : MIDTRANS_URLS.sandbox;
  return { ready: true, mode: isProduction ? "production" : "sandbox", serverKey, snapBaseUrl: urls.snap, apiBaseUrl: urls.api };
}

/** Ringkasan untuk Studio (Pengaturan → Toko): tanpa nilai kunci apa pun. */
export type PaymentConfigStatus = { mode: PaymentMode | null; ready: boolean; reason: string | null };

export function paymentConfigStatus(env: NodeJS.ProcessEnv = process.env): PaymentConfigStatus {
  const config = paymentConfig(env);
  return config.ready ? { mode: config.mode, ready: true, reason: null } : { mode: null, ready: false, reason: config.reason };
}

/** Host halaman bayar Midtrans yang sah untuk redirect_url (cegah redirect ke tempat lain). */
export function isMidtransRedirectUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && (parsed.hostname === "app.midtrans.com" || parsed.hostname === "app.sandbox.midtrans.com");
  } catch {
    return false;
  }
}

/**
 * Tenggang sebelum pesanan yang lewat batas bayar dikedaluwarsakan tanpa bertanya ke Midtrans: notifikasi
 * pembayaran detik terakhir bisa datang terlambat. Mode uji tanpa tenggang (tidak ada jaringan).
 */
export function expiryGraceMs(mode: PaymentMode | null): number {
  return mode === "mock" ? 0 : 10 * 60_000;
}
