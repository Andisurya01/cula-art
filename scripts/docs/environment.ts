// Lingkungan sementara untuk screenshot: database `galeri_docs`, folder unggahan/email sementara, dan
// server `next dev` di port sendiri. Semua dibuat ulang setiap run dan dibersihkan di akhir, jadi
// `galeri_dev`, folder `uploads/`, dan server lain (mis. preview di port 3100) tidak tersentuh.

import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { assertDocsDatabase, DOCS_DB_NAME } from "./guard";
import { sleep } from "./page";

export type DocsEnvironment = {
  databaseUrl: string;
  uploadDir: string;
  mailDir: string;
  port: number;
  siteUrl: string;
  /** Variabel lingkungan untuk proses anak (server, seed). Nilai rahasia dari .env dikosongkan. */
  env: NodeJS.ProcessEnv;
};

/**
 * Variabel untuk server dan skrip data. Kunci dan SMTP dari `.env` sengaja dikosongkan (variabel yang sudah
 * ada tidak ditimpa `.env`), AI dan pembayaran memakai mode uji, email ditulis ke folder sementara.
 */
export function childEnv(base: Omit<DocsEnvironment, "env">): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: base.databaseUrl,
    UPLOAD_DIR: base.uploadDir,
    SITE_URL: base.siteUrl,
    AI_MOCK: "1",
    ANTHROPIC_API_KEY: "",
    PAYMENT_MOCK: "1",
    MIDTRANS_SERVER_KEY: "",
    MIDTRANS_IS_PRODUCTION: "false",
    MAIL_MOCK: "1",
    MAIL_OUTBOX_DIR: base.mailDir,
    SMTP_HOST: "",
    SMTP_PORT: "465",
    SMTP_USER: "",
    SMTP_PASS: "",
    MAIL_FROM: "Galeri Contoh <toko@galeri.test>",
    OWNER_EMAIL: "pemilik@galeri.test",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  // next dev menentukan NODE_ENV sendiri; nilai warisan (mis. production) tidak boleh ikut. Reflect, karena
  // tipe Next menandai NODE_ENV read-only.
  Reflect.deleteProperty(env, "NODE_ENV");
  return env;
}

export async function freePort(preferred: number): Promise<number> {
  const tryPort = (port: number) =>
    new Promise<number | null>((resolve) => {
      const server = createServer();
      server.once("error", () => resolve(null));
      server.listen(port, () => server.close(() => resolve(port)));
    });
  for (let port = preferred; port < preferred + 50; port++) {
    if (await tryPort(port)) return port;
  }
  throw new Error(`Tidak ada port kosong mulai ${preferred}.`);
}

export async function makeTempDirs() {
  const root = await mkdtemp(path.join(os.tmpdir(), "galeri-docs-"));
  return { root, uploadDir: path.join(root, "uploads"), mailDir: path.join(root, "mail") };
}

export async function removeTempDir(root: string) {
  await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}

/** Koneksi ke database pengembangan, hanya untuk CREATE/DROP DATABASE galeri_docs. */
async function withAdminConnection<T>(devUrl: string, run: (db: PrismaClient) => Promise<T>): Promise<T> {
  const db = new PrismaClient({ datasources: { db: { url: devUrl } } });
  try {
    return await run(db);
  } finally {
    await db.$disconnect();
  }
}

export async function dropDocsDatabase(devUrl: string, docsUrl: string) {
  assertDocsDatabase(docsUrl);
  await withAdminConnection(devUrl, (db) => db.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DOCS_DB_NAME}" WITH (FORCE)`));
}

export async function createDocsDatabase(devUrl: string, docsUrl: string) {
  assertDocsDatabase(docsUrl);
  await dropDocsDatabase(devUrl, docsUrl);
  await withAdminConnection(devUrl, (db) => db.$executeRawUnsafe(`CREATE DATABASE "${DOCS_DB_NAME}"`));
}

/** Jalankan perintah lokal (npx/node) dan tunggu selesai; keluaran hanya ditampilkan jika gagal. */
export function run(command: string, args: string[], env: NodeJS.ProcessEnv, label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, shell: process.platform === "win32", stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout?.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr?.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} gagal (kode ${code}):\n${output.slice(-4000)}`));
    });
  });
}

export type DevServer = { stop: () => Promise<void>; logs: () => string };

/** `next dev` (build terpisah di .next/dev, tidak mengganggu `next start` yang memakai .next). */
export async function startDevServer(environment: DocsEnvironment): Promise<DevServer> {
  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const child: ChildProcess = spawn(process.execPath, [nextBin, "dev", "--port", String(environment.port)], {
    env: environment.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  const collect = (chunk: Buffer) => {
    output += chunk.toString();
    if (output.length > 200_000) output = output.slice(-100_000);
  };
  child.stdout?.on("data", collect);
  child.stderr?.on("data", collect);

  const exited = new Promise<number | null>((resolve) => child.once("exit", resolve));
  const start = Date.now();
  for (;;) {
    if (child.exitCode !== null) throw new Error(`next dev berhenti (kode ${child.exitCode}):\n${output.slice(-3000)}`);
    try {
      const response = await fetch(`${environment.siteUrl}/api/health`, { signal: AbortSignal.timeout(60_000) });
      if (response.ok) break;
    } catch {
      // server belum siap
    }
    if (Date.now() - start > 240_000) {
      child.kill();
      throw new Error(`next dev tidak siap dalam 4 menit:\n${output.slice(-3000)}`);
    }
    await sleep(1_000);
  }

  return {
    logs: () => output,
    stop: async () => {
      if (child.exitCode !== null) return;
      if (process.platform === "win32" && child.pid) {
        // next dev menjalankan proses anak; taskkill /T menghentikan seluruh pohon prosesnya.
        await new Promise((resolve) => spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" }).once("exit", resolve));
      } else {
        child.kill("SIGTERM");
      }
      await Promise.race([exited, sleep(10_000)]);
    },
  };
}
