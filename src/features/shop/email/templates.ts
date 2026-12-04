// Template email pesanan (S9): teks + HTML sederhana bergaya tema default (bukan database, seperti
// halaman offline dan Open Graph, T14). Fungsi murni. Semua teks dari data pesanan di-escape.

import { formatPriceIdr } from "@/features/gallery/format";
import { formatWib } from "@/lib/date";
import { defaultThemeTokens } from "@/lib/theme/defaults";
import type { OrderEmailKind } from "../events";
import { provinceName } from "../provinces";

export type EmailOrder = {
  code: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  note: string | null;
  subtotalIdr: number;
  shippingIdr: number;
  totalIdr: number;
  shippingZone: string;
  expiresAt: Date;
  courier: string | null;
  trackingNumber: string | null;
  items: { title: string; priceIdr: number }[];
};

export type EmailContext = {
  siteName: string;
  /** URL absolut halaman status pesanan (pembeli) atau detail pesanan Studio (pemilik). */
  link: string;
  /** Kontak pemilik untuk pertanyaan pembeli (opsional). */
  contact: string | null;
};

export type RenderedEmail = { subject: string; text: string; html: string };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Baris header email (Subject) tidak boleh mengandung baris baru. */
function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

type Block = { kind: "p"; text: string } | { kind: "items" } | { kind: "address" } | { kind: "button"; label: string };

type Spec = { subject: string; heading: string; blocks: Block[] };

function specFor(kind: OrderEmailKind, order: EmailOrder): Spec {
  const deadline = formatWib(order.expiresAt, "d MMMM yyyy, HH.mm 'WIB'");
  switch (kind) {
    case "created":
      return {
        subject: `Pesanan ${order.code} menunggu pembayaran`,
        // Tanpa nama pembeli: email ini bisa dipicu ke alamat sembarang oleh siapa pun yang checkout,
        // jadi isinya tidak memuat teks bebas dari form (cegah email phishing lewat SMTP pemilik).
        heading: "Terima kasih atas pesananmu",
        blocks: [
          { kind: "p", text: `Pesanan ${order.code} sudah kami terima. Karya disimpan untukmu sampai ${deadline}. Selesaikan pembayaran sebelum batas waktu itu; setelahnya pesanan otomatis batal.` },
          { kind: "items" },
          { kind: "button", label: "Lihat status dan bayar" },
        ],
      };
    case "paid":
      return {
        subject: `Pembayaran pesanan ${order.code} diterima`,
        heading: "Pembayaran diterima",
        blocks: [
          { kind: "p", text: `Pembayaran untuk pesanan ${order.code} sudah kami terima. Karya akan dikemas dengan hati-hati, dan kami mengirim email lagi beserta nomor resi saat paket dikirim.` },
          { kind: "items" },
          { kind: "address" },
          { kind: "button", label: "Lihat status pesanan" },
        ],
      };
    case "shipped":
      return {
        subject: `Pesanan ${order.code} sudah dikirim`,
        heading: "Pesananmu dalam perjalanan",
        blocks: [
          {
            kind: "p",
            text: `Pesanan ${order.code} sudah dikirim${order.courier ? ` lewat ${order.courier}` : ""}${order.trackingNumber ? ` dengan nomor resi ${order.trackingNumber}` : ""}.`,
          },
          { kind: "items" },
          { kind: "address" },
          { kind: "button", label: "Lihat status pesanan" },
        ],
      };
    case "cancelled":
      return {
        subject: `Pesanan ${order.code} dibatalkan`,
        heading: "Pesanan dibatalkan",
        blocks: [
          { kind: "p", text: `Pesanan ${order.code} dibatalkan sebelum dibayar, jadi tidak ada tagihan. Jika masih berminat, karya yang masih tersedia bisa dipesan lagi dari galeri.` },
          { kind: "items" },
          { kind: "button", label: "Lihat status pesanan" },
        ],
      };
    case "expired":
      return {
        subject: `Pesanan ${order.code} kedaluwarsa`,
        heading: "Batas waktu bayar lewat",
        blocks: [
          { kind: "p", text: `Pembayaran untuk pesanan ${order.code} tidak kami terima sampai ${deadline}, jadi pesanan otomatis batal dan karya kembali tersedia untuk umum.` },
          { kind: "items" },
          { kind: "button", label: "Lihat status pesanan" },
        ],
      };
    case "owner_paid":
      return {
        subject: `Pesanan dibayar: ${order.code} (${formatPriceIdr(order.totalIdr)})`,
        heading: "Ada pesanan yang perlu diproses",
        blocks: [
          { kind: "p", text: `${order.buyerName} sudah membayar pesanan ${order.code}. Kemas karyanya, lalu tandai Dikirim beserta nomor resi di Studio.` },
          { kind: "items" },
          { kind: "address" },
          { kind: "button", label: "Buka pesanan di Studio" },
        ],
      };
  }
}

function addressLines(order: EmailOrder): string[] {
  return [
    order.buyerName,
    order.buyerPhone,
    ...order.address.split("\n"),
    `${order.district}, ${order.city}`,
    `${provinceName(order.province)} ${order.postalCode}`,
    ...(order.note ? [`Catatan: ${order.note}`] : []),
  ];
}

function itemLines(order: EmailOrder): string[] {
  return [
    ...order.items.map((item) => `- ${item.title}: ${formatPriceIdr(item.priceIdr)}`),
    `Ongkir (${order.shippingZone}): ${formatPriceIdr(order.shippingIdr)}`,
    `Total: ${formatPriceIdr(order.totalIdr)}`,
  ];
}

export function renderOrderEmail(kind: OrderEmailKind, order: EmailOrder, ctx: EmailContext): RenderedEmail {
  const spec = specFor(kind, order);
  const subject = oneLine(`${spec.subject} · ${ctx.siteName}`);
  const footer = ctx.contact ? `Ada pertanyaan? Hubungi ${ctx.contact}.` : null;

  const textParts: string[] = [spec.heading, ""];
  for (const block of spec.blocks) {
    if (block.kind === "p") textParts.push(block.text, "");
    if (block.kind === "items") textParts.push(...itemLines(order), "");
    if (block.kind === "address") textParts.push("Dikirim ke:", ...addressLines(order), "");
    if (block.kind === "button") textParts.push(`${block.label}: ${ctx.link}`, "");
  }
  if (footer) textParts.push(footer);
  textParts.push(ctx.siteName);
  const text = textParts.join("\n");

  const c = defaultThemeTokens().colors.light;
  const font = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const html: string[] = [
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head>`,
    `<body style="margin:0;padding:24px 12px;background:${c.background};color:${c.text};font-family:${font};">`,
    `<div style="max-width:560px;margin:0 auto;background:${c.surface};border:1px solid ${c.border};border-radius:20px;padding:28px;">`,
    `<p style="margin:0 0 16px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${c.textMuted};">${escapeHtml(ctx.siteName)}</p>`,
    `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;">${escapeHtml(spec.heading)}</h1>`,
  ];
  for (const block of spec.blocks) {
    if (block.kind === "p") html.push(`<p style="margin:0 0 16px;font-size:15px;line-height:1.55;">${escapeHtml(block.text)}</p>`);
    if (block.kind === "items") {
      const rows = order.items
        .map((item) => `<tr><td style="padding:6px 0;">${escapeHtml(item.title)}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;">${escapeHtml(formatPriceIdr(item.priceIdr))}</td></tr>`)
        .join("");
      html.push(
        `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;margin:0 0 16px;border-top:1px solid ${c.border};">`,
        rows,
        `<tr><td style="padding:6px 0;color:${c.textMuted};">Ongkir (${escapeHtml(order.shippingZone)})</td><td style="padding:6px 0;text-align:right;white-space:nowrap;color:${c.textMuted};">${escapeHtml(formatPriceIdr(order.shippingIdr))}</td></tr>`,
        `<tr><td style="padding:8px 0;border-top:1px solid ${c.border};font-weight:600;">Total</td><td style="padding:8px 0;border-top:1px solid ${c.border};text-align:right;font-weight:600;white-space:nowrap;">${escapeHtml(formatPriceIdr(order.totalIdr))}</td></tr>`,
        `</table>`,
      );
    }
    if (block.kind === "address") {
      html.push(
        `<p style="margin:0 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${c.textMuted};">Dikirim ke</p>`,
        `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;">${addressLines(order).map(escapeHtml).join("<br>")}</p>`,
      );
    }
    if (block.kind === "button") {
      html.push(
        `<p style="margin:8px 0 20px;"><a href="${escapeHtml(ctx.link)}" style="display:inline-block;background:${c.primary};color:${c.primaryText};text-decoration:none;padding:12px 20px;border-radius:999px;font-size:14px;font-weight:600;">${escapeHtml(block.label)} ↗</a></p>`,
      );
    }
  }
  if (footer) html.push(`<p style="margin:0;font-size:13px;color:${c.textMuted};">${escapeHtml(footer)}</p>`);
  html.push(`</div></body></html>`);

  return { subject, text, html: html.join("") };
}
