// npm run docs:screenshots — buat ulang semua screenshot dokumentasi di docs/gambar/ (Fase 9, G3-G6).
//
//   npm run docs:screenshots                      semua screenshot (± 6-10 menit, kebanyakan kompilasi next dev)
//   npm run docs:screenshots -- --hanya pesanan   hanya screenshot yang path file-nya memuat "pesanan"
//   npm run docs:screenshots -- --jelajah /studio/ide   cetak tombol/label/judul di halaman (untuk menulis daftar)
//
// Cara kerja: database sementara `galeri_docs` (server PostgreSQL yang sama dengan galeri_dev) dibuat
// ulang dan diisi data contoh, server `next dev` dijalankan di port sendiri (mulai 3200) dengan mode uji
// AI/pembayaran/email, Chrome headless mengambil gambar sesuai daftar di scripts/docs/shots.ts, PNG
// dikompres ke WebP, lalu database, file unggahan, dan email sementara dihapus. galeri_dev, folder
// uploads/, dan server lain yang sedang jalan tidak disentuh; kunci dan SMTP dari .env tidak dipakai.
// Pengaman: hanya jalan jika DATABASE_URL menunjuk galeri_dev di localhost dan NODE_ENV bukan production.

import { spawnSync } from "node:child_process";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { launchChrome, type Browser } from "./docs/cdp";
import { createContext, type ShotContext } from "./docs/context";
import {
  childEnv,
  createDocsDatabase,
  dropDocsDatabase,
  freePort,
  makeTempDirs,
  removeTempDir,
  startDevServer,
  type DevServer,
  type DocsEnvironment,
} from "./docs/environment";
import { docsDatabaseUrl, docsSiteUrl, DocsGuardError } from "./docs/guard";
import { Page, type PageIssue } from "./docs/page";
import { createDocsAdmin, prepareDatabase, seedDocsData } from "./docs/seed";
import type { Shot } from "./docs/shot-types";
import { SHOTS } from "./docs/shots";

// Node 20: WebSocket global butuh --experimental-websocket. Jalankan ulang diri sendiri dengan flag itu.
if (typeof WebSocket === "undefined" && !process.env.DOCS_WS_RESPAWN) {
  const result = spawnSync(process.execPath, ["--experimental-websocket", ...process.execArgv, ...process.argv.slice(1)], {
    stdio: "inherit",
    env: { ...process.env, DOCS_WS_RESPAWN: "1" },
  });
  process.exit(result.status ?? 1);
}

const IMAGE_ROOT = path.join(process.cwd(), "docs", "gambar");
const MAX_WIDTH = 1600;

function argValue(name: string): string | null {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : (process.argv[index + 1] ?? null);
}

function log(message: string) {
  console.log(`[docs] ${message}`);
}

/** Jumlah baris per tabel galeri_dev, untuk memastikan skrip tidak mengubahnya. */
async function devTableCounts(devUrl: string): Promise<Record<string, number>> {
  const db = new PrismaClient({ datasources: { db: { url: devUrl } } });
  try {
    const rows = await db.$queryRawUnsafe<{ table_name: string }[]>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations' ORDER BY table_name",
    );
    const counts: Record<string, number> = {};
    for (const { table_name } of rows) {
      const [{ count }] = await db.$queryRawUnsafe<{ count: bigint }[]>(`SELECT count(*)::bigint AS count FROM "${table_name}"`);
      counts[table_name] = Number(count);
    }
    return counts;
  } finally {
    await db.$disconnect();
  }
}

async function saveImage(png: Buffer, file: string) {
  const target = path.join(IMAGE_ROOT, `${file}.webp`);
  await mkdir(path.dirname(target), { recursive: true });
  const webp = await sharp(png).resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toBuffer();
  await writeFile(target, webp);
  return webp.length;
}

/** Hapus gambar lama yang tidak ada lagi di daftar (hanya saat semua screenshot dibuat). */
async function removeStaleImages(shots: Shot[]) {
  const wanted = new Set(shots.map((shot) => path.normalize(`${shot.file}.webp`)));
  const walk = async (dir: string): Promise<string[]> => {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    const files: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) files.push(...(await walk(full)));
      else if (entry.name.endsWith(".webp")) files.push(full);
    }
    return files;
  };
  for (const file of await walk(IMAGE_ROOT)) {
    if (!wanted.has(path.normalize(path.relative(IMAGE_ROOT, file)))) {
      await rm(file);
      log(`gambar lama dihapus: ${path.relative(process.cwd(), file)}`);
    }
  }
}

async function runShot(ctx: ShotContext, shot: Shot) {
  const { page } = ctx;
  const target = typeof shot.path === "function" ? await shot.path(ctx) : shot.path;
  const needsAuth = shot.auth ?? (target?.startsWith("/studio") ?? ctx.loggedIn);
  if (needsAuth && !ctx.loggedIn) await ctx.ensureLoggedIn();
  if (!needsAuth && ctx.loggedIn && target !== undefined) await ctx.logout();
  await page.setup(shot.viewport ?? "desktop", shot.mode ?? "light");
  if (target !== undefined) await page.goto(target);
  if (shot.prepare) await shot.prepare(ctx);
  await page.checkOverflow(shot.file);
  const png = await page.capture(shot.capture ?? {});
  const bytes = await saveImage(png, shot.file);
  if (shot.after) await shot.after(ctx);
  return bytes;
}

/** --jelajah: daftar judul, tombol, tautan, dan label di halaman (pisahkan beberapa path dengan koma). */
async function explore(ctx: ShotContext, targets: string[]) {
  const viewport = argValue("--layar") === "mobile" ? "mobile" : "desktop";
  for (const [index, target] of targets.entries()) {
    if (target.startsWith("/studio")) await ctx.ensureLoggedIn();
    await ctx.page.setup(viewport, "light");
    await ctx.page.goto(target);
    const summary = await ctx.page.evaluate<string>(`(() => {
      const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
      const lines = [];
      for (const el of document.querySelectorAll("h1, h2, h3, h4, button, a, [role=tab], [role=button], label, summary, input, textarea, select, [role=combobox]")) {
        if (el.getClientRects().length === 0) continue;
        const tag = el.tagName.toLowerCase();
        const text = norm(el.innerText || el.value || "");
        const attr = (name) => el.getAttribute(name);
        const extra = [attr("aria-label") && "aria=" + attr("aria-label"), attr("placeholder") && "ph=" + attr("placeholder"), attr("href") && "href=" + attr("href"), attr("name") && "name=" + attr("name"), attr("type") && "type=" + attr("type")].filter(Boolean).join(" ");
        lines.push(tag + ": " + text.slice(0, 80) + (extra ? "  [" + extra + "]" : ""));
      }
      return lines.join("\\n");
    })()`);
    console.log(`\n===== ${target} =====\n${summary}`);
    const out = path.join(process.cwd(), `.docs-jelajah-${index + 1}.png`);
    await writeFile(out, await ctx.page.capture({}));
    log(`screenshot jelajah: ${out}`);
  }
}

async function main() {
  try {
    process.loadEnvFile(".env");
  } catch {
    // Tanpa .env: guard di bawah memberi pesan.
  }
  const devUrl = process.env.DATABASE_URL ?? "";
  const docsUrl = docsDatabaseUrl(process.env.DATABASE_URL, process.env.NODE_ENV);
  const only = argValue("--hanya");
  const exploreTarget = argValue("--jelajah");
  const shots = only ? SHOTS.filter((shot) => shot.file.includes(only)) : SHOTS;
  if (shots.length === 0 && !exploreTarget) throw new Error(`Tidak ada screenshot yang cocok dengan "${only}".`);

  const before = await devTableCounts(devUrl);
  const temp = await makeTempDirs();
  const port = await freePort(3200);
  const base = { databaseUrl: docsUrl, uploadDir: temp.uploadDir, mailDir: temp.mailDir, port, siteUrl: docsSiteUrl(port) };
  const environment: DocsEnvironment = { ...base, env: childEnv(base) };

  let db: PrismaClient | null = null;
  let server: DevServer | null = null;
  let browser: Browser | null = null;
  const issues: (PageIssue & { shot: string })[] = [];
  const started = Date.now();
  try {
    log("menyiapkan database galeri_docs…");
    await createDocsDatabase(devUrl, docsUrl);
    await prepareDatabase(environment);
    db = new PrismaClient({ datasources: { db: { url: docsUrl } } });
    await seedDocsData(db, temp.uploadDir);
    const admin = await createDocsAdmin(db);

    log(`menjalankan next dev di ${environment.siteUrl}…`);
    server = await startDevServer(environment);
    browser = await launchChrome();
    const page = await Page.open(browser, environment.siteUrl);
    const ctx = createContext(page, db, admin);

    if (exploreTarget) {
      await explore(ctx, exploreTarget.split(",").map((target) => target.trim()).filter(Boolean));
      return;
    }

    let totalBytes = 0;
    for (const [index, shot] of shots.entries()) {
      const t0 = Date.now();
      const issueStart = page.issues.length;
      try {
        const bytes = await runShot(ctx, shot);
        totalBytes += bytes;
        log(`${String(index + 1).padStart(2)}/${shots.length} ${shot.file} (${Math.round(bytes / 1024)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      } catch (error) {
        const out = path.join(process.cwd(), ".docs-gagal.png");
        await writeFile(out, await page.capture({})).catch(() => undefined);
        throw new Error(`Screenshot ${shot.file} gagal: ${error instanceof Error ? error.message : String(error)}\n(layar terakhir: ${out})`);
      }
      issues.push(...page.issues.slice(issueStart).map((issue) => ({ ...issue, shot: shot.file })));
    }
    if (!only) await removeStaleImages(SHOTS);
    log(`${shots.length} screenshot, ${Math.round(totalBytes / 1024)} KB, ${Math.round((Date.now() - started) / 1000)} detik.`);
  } catch (error) {
    if (server) console.error(server.logs().slice(-3000));
    throw error;
  } finally {
    await browser?.close().catch(() => undefined);
    await server?.stop().catch(() => undefined);
    await db?.$disconnect().catch(() => undefined);
    await dropDocsDatabase(devUrl, docsUrl).catch((error) => console.error(`galeri_docs gagal dihapus: ${error}`));
    await removeTempDir(temp.root).catch(() => undefined);
    log("galeri_docs, file unggahan, dan email sementara sudah dihapus.");
  }

  if (issues.length > 0) {
    log(`${issues.length} catatan dari browser:`);
    for (const issue of issues) console.log(`  - [${issue.shot}] ${issue.kind}: ${issue.message}`);
  }
  const after = await devTableCounts(devUrl);
  const changed = Object.keys({ ...before, ...after }).filter((table) => before[table] !== after[table]);
  if (changed.length > 0) {
    log(`PERHATIAN: jumlah baris galeri_dev berubah selama skrip berjalan (${changed.join(", ")}). Skrip ini tidak menulis ke galeri_dev; cek apakah ada server lain yang dipakai.`);
  } else {
    log("galeri_dev tidak berubah.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof DocsGuardError ? error.message : error);
  process.exitCode = 1;
});
