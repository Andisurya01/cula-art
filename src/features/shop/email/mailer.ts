import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { isLocalSiteUrl } from "@/lib/site";
import type { RenderedEmail } from "./templates";

// Pengirim email (S9). SMTP akun email sendiri lewat nodemailer; SATU-SATUNYA pembaca SMTP_* dan MAIL_*.
// Mode uji (MAIL_MOCK=1): email ditulis sebagai file .eml + .html ke MAIL_OUTBOX_DIR (default ./.mail-outbox),
// tidak dikirim. Alamat dan isi email tidak pernah ditulis ke log.

export type MailResult = { ok: true } | { ok: false; reason: string };

export type MailStatus = { mode: "mock" | "smtp"; ready: boolean; reason: string | null; ownerEmailSet: boolean };

function env(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function mailStatus(): MailStatus {
  const ownerEmailSet = env("OWNER_EMAIL") !== "";
  if (env("MAIL_MOCK") === "1") {
    // Sama seperti PAYMENT_MOCK: hanya di situs lokal. Di server publik email pembeli tidak boleh diam-diam
    // berakhir di folder lokal, jadi statusnya "belum siap" dan pengiriman gagal dengan alasan jelas.
    return isLocalSiteUrl(process.env.SITE_URL)
      ? { mode: "mock", ready: true, reason: null, ownerEmailSet }
      : { mode: "mock", ready: false, reason: "MAIL_MOCK hanya untuk situs lokal (SITE_URL bukan localhost/.test)", ownerEmailSet };
  }
  const missing = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"].filter((name) => env(name) === "");
  return missing.length
    ? { mode: "smtp", ready: false, reason: `${missing.join(", ")} belum diisi`, ownerEmailSet }
    : { mode: "smtp", ready: true, reason: null, ownerEmailSet };
}

export function ownerEmail(): string | null {
  return env("OWNER_EMAIL") || null;
}

let transporter: Transporter | null = null;

function smtpTransport(): Transporter {
  if (transporter) return transporter;
  const port = Number(env("SMTP_PORT") || "465");
  transporter = nodemailer.createTransport({
    host: env("SMTP_HOST"),
    port,
    // 465 = TLS langsung; 587 = STARTTLS (wajib, bukan teks polos).
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: env("SMTP_USER"), pass: env("SMTP_PASS") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transporter;
}

// `turbopackIgnore`: path ditentukan saat runtime (sama seperti UPLOAD_DIR di `src/lib/storage.ts`);
// tanpa penanda ini Turbopack menelusuri seluruh proyek ke output server.
function outboxDir(): string {
  return resolve(/*turbopackIgnore: true*/ process.cwd(), env("MAIL_OUTBOX_DIR") || ".mail-outbox");
}

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

async function writeToOutbox(to: string, email: RenderedEmail, tag: string): Promise<void> {
  const dir = outboxDir();
  await mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  const base = join(dir, `${stamp()}-${tag.replace(/[^A-Za-z0-9_-]/g, "_")}`);
  const from = env("MAIL_FROM") || "Galeri <noreply@localhost>";
  // Simpan pesan MIME lengkap persis seperti yang akan dikirim SMTP, plus HTML untuk dibuka di browser.
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" });
  const info = await stream.sendMail({ from, to, subject: email.subject, text: email.text, html: email.html });
  await writeFile(/*turbopackIgnore: true*/ `${base}.eml`, info.message as Buffer);
  await writeFile(/*turbopackIgnore: true*/ `${base}.html`, email.html, "utf8");
  console.info(`[mail-mock] email ditulis ke folder uji: ${base}.eml`);
}

/**
 * Kirim satu email. Tidak pernah melempar: kegagalan dikembalikan sebagai alasan singkat tanpa alamat
 * atau isi email (dicatat di linimasa pesanan, bisa dikirim ulang dari Studio).
 */
export async function sendMail(to: string, email: RenderedEmail, tag: string): Promise<MailResult> {
  const status = mailStatus();
  try {
    if (status.mode === "mock" && status.ready) {
      await writeToOutbox(to, email, tag);
      return { ok: true };
    }
    if (!status.ready) return { ok: false, reason: status.reason ?? "SMTP belum diatur" };
    await smtpTransport().sendMail({ from: env("MAIL_FROM"), to, subject: email.subject, text: email.text, html: email.html });
    return { ok: true };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
    return { ok: false, reason: code ? `server email menolak (${code})` : "server email tidak bisa dihubungi" };
  }
}
