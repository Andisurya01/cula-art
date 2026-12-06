import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mailStatus, sendMail } from "./mailer";

const EMAIL = { subject: "Uji", text: "Halo", html: "<p>Halo</p>" };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("MAIL_MOCK hanya untuk situs lokal", () => {
  it("situs lokal: mode uji siap", () => {
    vi.stubEnv("MAIL_MOCK", "1");
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    expect(mailStatus()).toMatchObject({ mode: "mock", ready: true, reason: null });
  });

  it("situs publik: belum siap, email tidak ditulis ke folder lokal", async () => {
    vi.stubEnv("MAIL_MOCK", "1");
    vi.stubEnv("SITE_URL", "https://galeri-contoh.com");
    vi.stubEnv("MAIL_OUTBOX_DIR", "__tidak-boleh-dibuat__");
    expect(mailStatus()).toMatchObject({ mode: "mock", ready: false });
    expect(mailStatus().reason).toContain("MAIL_MOCK hanya untuk situs lokal");
    expect(await sendMail("pembeli@contoh.test", EMAIL, "uji")).toEqual({ ok: false, reason: mailStatus().reason });
    expect(existsSync("__tidak-boleh-dibuat__")).toBe(false);
  });
});
