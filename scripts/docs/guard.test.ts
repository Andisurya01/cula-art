import { describe, expect, it } from "vitest";
import { assertDocsDatabase, DocsGuardError, docsDatabaseUrl, docsSiteUrl } from "./guard";

const DEV = "postgresql://galeri:rahasia@localhost:5432/galeri_dev?schema=public";

describe("docsDatabaseUrl", () => {
  it("mengganti galeri_dev lokal dengan galeri_docs dan mempertahankan parameter", () => {
    const url = new URL(docsDatabaseUrl(DEV, "development"));
    expect(url.pathname).toBe("/galeri_docs");
    expect(url.hostname).toBe("localhost");
    expect(url.searchParams.get("schema")).toBe("public");
  });

  it("menerima 127.0.0.1 dan NODE_ENV kosong", () => {
    const url = docsDatabaseUrl("postgres://galeri:x@127.0.0.1:5432/galeri_dev", undefined);
    expect(new URL(url).pathname).toBe("/galeri_docs");
  });

  it.each([
    ["database lain", "postgresql://galeri:x@localhost:5432/galeri_test"],
    ["database produksi", "postgresql://galeri:x@localhost:5432/galeri"],
    ["galeri_docs langsung", "postgresql://galeri:x@localhost:5432/galeri_docs"],
    ["host bukan lokal", "postgresql://galeri:x@db.example.com:5432/galeri_dev"],
    ["host mirip lokal", "postgresql://galeri:x@localhost.example.com:5432/galeri_dev"],
    ["bukan PostgreSQL", "mysql://galeri:x@localhost:3306/galeri_dev"],
    ["tanpa nama database", "postgresql://galeri:x@localhost:5432"],
    ["bukan URL", "galeri_dev"],
  ])("menolak %s", (_label, value) => {
    expect(() => docsDatabaseUrl(value, "development")).toThrow(DocsGuardError);
  });

  it("menolak DATABASE_URL kosong", () => {
    expect(() => docsDatabaseUrl(undefined, "development")).toThrow(DocsGuardError);
    expect(() => docsDatabaseUrl("", "development")).toThrow(DocsGuardError);
  });

  it("menolak NODE_ENV production walaupun URL lokal", () => {
    expect(() => docsDatabaseUrl(DEV, "production")).toThrow(/production/);
  });
});

describe("assertDocsDatabase", () => {
  it("hanya galeri_docs di localhost yang boleh dibuat atau dihapus", () => {
    expect(() => assertDocsDatabase(docsDatabaseUrl(DEV, "development"))).not.toThrow();
    expect(() => assertDocsDatabase(DEV)).toThrow(DocsGuardError);
    expect(() => assertDocsDatabase("postgresql://galeri:x@db.example.com/galeri_docs")).toThrow(DocsGuardError);
  });
});

describe("docsSiteUrl", () => {
  it("selalu localhost", () => {
    expect(docsSiteUrl(3200)).toBe("http://localhost:3200");
    expect(() => docsSiteUrl(80)).toThrow(DocsGuardError);
  });
});
