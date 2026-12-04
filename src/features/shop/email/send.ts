import "server-only";
import { db } from "@/lib/db";
import { routes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/site";
import { emailEventMessage, type OrderEmailKind } from "../events";
import { ownerEmail, sendMail } from "./mailer";
import { renderOrderEmail } from "./templates";

/**
 * Kirim satu email pesanan dan catat hasilnya di linimasa (S9). Tidak pernah melempar: gagal kirim tidak
 * membatalkan apa pun, dan bisa dikirim ulang dari Studio.
 */
export async function sendOrderEmail(orderId: string, kind: OrderEmailKind): Promise<{ ok: boolean }> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: { select: { title: true, priceIdr: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!order) return { ok: false };

  const setting = await db.setting.findUnique({
    where: { id: "default" },
    select: { siteName: true, contactEmail: true, whatsapp: true },
  });
  const siteName = setting?.siteName?.trim() || "Galeri & Studio Karya";
  const contact = setting?.contactEmail?.trim() || (setting?.whatsapp ? `WhatsApp +${setting.whatsapp}` : null);

  const toOwner = kind === "owner_paid";
  const to = toOwner ? ownerEmail() : order.buyerEmail;
  let result: { ok: true } | { ok: false; reason: string };
  if (!to) {
    result = { ok: false, reason: "OWNER_EMAIL belum diisi" };
  } else {
    const email = renderOrderEmail(kind, order, {
      siteName,
      contact: toOwner ? null : contact,
      link: absoluteUrl(toOwner ? routes.studio.order(order.id) : routes.gallery.order(order.statusToken)),
    });
    result = await sendMail(to, email, `${order.code}-${kind}`);
  }

  await db.orderEvent.create({
    data: {
      orderId,
      type: result.ok ? "EMAIL_SENT" : "EMAIL_FAILED",
      message: emailEventMessage(kind, result.ok, result.ok ? undefined : result.reason),
    },
  });
  return { ok: result.ok };
}
