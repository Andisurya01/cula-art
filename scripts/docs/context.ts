// Konteks yang dibagikan ke setiap screenshot: tab Chrome, database galeri_docs, dan aksi bersama (login).

import type { PrismaClient } from "@prisma/client";
import { DIALOG, type Page, type Target } from "./page";
import { docsTotpCode, type DocsAdmin } from "./seed";

export type ShotContext = {
  page: Page;
  db: PrismaClient;
  admin: DocsAdmin;
  /** Login lewat halaman /masuk bila belum (password → kode 2FA). */
  ensureLoggedIn: () => Promise<void>;
  /** Hapus cookie sesi (pengunjung Galeri tanpa login). */
  logout: () => Promise<void>;
  /** Isi kode 2FA saat ini ke kolom yang sedang tampil. */
  fillTotp: (target: Target) => Promise<void>;
  loggedIn: boolean;
};

export function createContext(page: Page, db: PrismaClient, admin: DocsAdmin): ShotContext {
  const ctx: ShotContext = {
    page,
    db,
    admin,
    loggedIn: false,
    async fillTotp(target) {
      await page.fill(target, await docsTotpCode(db));
    },
    async ensureLoggedIn() {
      if (ctx.loggedIn) return;
      await page.goto("/masuk");
      if (await page.locate({ text: "Kamu sudah masuk" })) {
        ctx.loggedIn = true;
        return;
      }
      await page.fill({ label: "Email" }, admin.email);
      await page.fill({ label: "Password" }, admin.password);
      await page.click({ text: "Lanjut", exact: true });
      await page.waitFor({ label: "Kode" }, 30_000);
      const setup = await page.locate({ label: "Kode dari aplikasi" });
      await ctx.fillTotp({ label: setup ? "Kode dari aplikasi" : "Kode 2FA" });
      await page.click({ text: setup ? "Aktifkan" : "Masuk", exact: true });
      if (setup) {
        await page.click({ text: "Saya sudah menyimpan kode ini" });
        await page.click({ text: "Lanjut ke Studio" });
      }
      await page.waitFor({ text: "+ Ide" }, 60_000).catch(() => page.waitFor({ css: "nav" }));
      ctx.loggedIn = true;
    },
    async logout() {
      await page.clearCookies();
      ctx.loggedIn = false;
    },
  };
  return ctx;
}

export { DIALOG };
