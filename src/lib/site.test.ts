import { describe, expect, it } from "vitest";
import { isLocalSiteUrl } from "./site";

describe("isLocalSiteUrl (pengaman mode uji PAYMENT_MOCK, AI_MOCK, MAIL_MOCK)", () => {
  it("lokal: kosong, localhost, 127.0.0.1, [::1], *.localhost, *.test", () => {
    expect(
      [undefined, "", "http://localhost:3000", "http://127.0.0.1:3000", "http://[::1]:3000", "http://app.localhost", "https://galeri.test"].map(
        isLocalSiteUrl,
      ),
    ).toEqual([true, true, true, true, true, true, true]);
  });

  it("bukan lokal: domain publik, subdomain test, dan URL rusak", () => {
    expect(["https://contoh.com", "https://test.contoh.com", "https://localhost.contoh.com", "bukan url"].map(isLocalSiteUrl)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});
