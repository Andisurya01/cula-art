// URL publik situs (sitemap, Open Graph, tautan WhatsApp). Dibaca dari SITE_URL.

const DEFAULT_SITE_URL = "http://localhost:3000";

/** `SITE_URL` tanpa garis miring di akhir; default localhost saat development. */
export function getSiteUrl(): string {
  const raw = process.env.SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const url = new URL(raw);
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/**
 * SITE_URL kosong (default localhost), localhost/127.0.0.1/[::1], atau host `*.localhost`/`*.test`.
 * Mode uji (PAYMENT_MOCK, AI_MOCK, MAIL_MOCK) hanya aktif di situs lokal, supaya tidak pernah menyala di server publik.
 */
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

/** URL absolut untuk path internal, mis. `absoluteUrl("/karya/naga")`. */
export function absoluteUrl(path: string): string {
  return new URL(path, `${getSiteUrl()}/`).toString();
}
