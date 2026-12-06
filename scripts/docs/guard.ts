// Pengaman skrip screenshot dokumentasi (G6 di docs/FASE-9.md). Fungsi murni, dites di guard.test.ts.
//
// Skrip hanya boleh jalan di laptop pengembangan: DATABASE_URL harus menunjuk `galeri_dev` di localhost
// dan NODE_ENV bukan production. Data screenshot dibuat di database terpisah `galeri_docs` (server yang
// sama, role yang sama) yang dibuat ulang setiap run lalu dihapus, jadi `galeri_dev` tidak pernah disentuh.

export const DEV_DB_NAME = "galeri_dev";
export const DOCS_DB_NAME = "galeri_docs";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export class DocsGuardError extends Error {}

/** Nama database dari connection string PostgreSQL (tanpa `/` di depan), atau null jika tidak terbaca. */
export function databaseName(url: URL): string | null {
  const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
  return name.length > 0 ? name : null;
}

/**
 * Connection string `galeri_docs` dari DATABASE_URL lokal. Melempar `DocsGuardError` jika NODE_ENV production,
 * URL tidak valid, host bukan lokal, atau database bukan `galeri_dev`.
 */
export function docsDatabaseUrl(baseUrl: string | undefined, nodeEnv: string | undefined): string {
  if (nodeEnv === "production") {
    throw new DocsGuardError("NODE_ENV=production: skrip screenshot hanya untuk laptop pengembangan.");
  }
  if (!baseUrl) throw new DocsGuardError("DATABASE_URL kosong. Isi .env dulu (lihat README).");

  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new DocsGuardError("DATABASE_URL bukan URL yang valid.");
  }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new DocsGuardError("DATABASE_URL harus PostgreSQL (postgresql://…).");
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new DocsGuardError(`DATABASE_URL menunjuk host "${url.hostname}", bukan localhost. Skrip dibatalkan.`);
  }
  const name = databaseName(url);
  if (name !== DEV_DB_NAME) {
    throw new DocsGuardError(`DATABASE_URL menunjuk database "${name ?? "(kosong)"}", bukan ${DEV_DB_NAME}. Skrip dibatalkan.`);
  }

  const docs = new URL(url.toString());
  docs.pathname = `/${DOCS_DB_NAME}`;
  return docs.toString();
}

/** Pemeriksaan ulang tepat sebelum DROP/CREATE: hanya `galeri_docs` di localhost yang boleh dihapus. */
export function assertDocsDatabase(docsUrl: string): void {
  const url = new URL(docsUrl);
  if (!LOCAL_HOSTS.has(url.hostname) || databaseName(url) !== DOCS_DB_NAME) {
    throw new DocsGuardError(`Menolak membuat atau menghapus database selain ${DOCS_DB_NAME} di localhost.`);
  }
}

/** SITE_URL server screenshot: selalu localhost, supaya mode uji pembayaran (PAYMENT_MOCK) boleh aktif. */
export function docsSiteUrl(port: number): string {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new DocsGuardError("Port tidak valid.");
  return `http://localhost:${port}`;
}
