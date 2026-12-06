"use client";

import { CircleCheck, Copy, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ShopSettingsPageData } from "../../queries";
import { isPublicHttpsUrl } from "../../utils";

type PaymentStatus = ShopSettingsPageData["payment"];
type MailStatus = ShopSettingsPageData["mail"];

const PAYMENT_MODE_LABELS: Record<NonNullable<PaymentStatus["mode"]>, string> = {
  mock: "Mode uji",
  sandbox: "Sandbox",
  production: "Produksi",
};

function paymentNote(payment: PaymentStatus): React.ReactNode {
  if (!payment.ready) {
    return (
      <>
        {payment.reason ? `${payment.reason}. ` : ""}Isi <Env name="MIDTRANS_SERVER_KEY" /> dan{" "}
        <Env name="MIDTRANS_IS_PRODUCTION" /> di .env server, lalu restart.
      </>
    );
  }
  switch (payment.mode) {
    case "mock":
      return (
        <>
          <Env name="PAYMENT_MOCK=1" />: halaman bayar tiruan tanpa uang sungguhan, hanya untuk uji lokal.
        </>
      );
    case "sandbox":
      return <>Midtrans Sandbox: pembayaran hanya simulasi. Untuk berjualan pakai kunci Production.</>;
    default:
      return <>Midtrans Production: pembayaran sungguhan.</>;
  }
}

function mailNote(mail: MailStatus): React.ReactNode {
  if (mail.mode === "mock" && !mail.ready) {
    return (
      <>
        <Env name="MAIL_MOCK=1" /> hanya untuk situs lokal, jadi email pembeli tidak terkirim. Hapus{" "}
        <Env name="MAIL_MOCK" /> dari .env server lalu restart.
      </>
    );
  }
  if (mail.mode === "mock") {
    return (
      <>
        <Env name="MAIL_MOCK=1" />: email tidak dikirim, hanya ditulis ke folder lokal.
      </>
    );
  }
  if (!mail.ready) {
    return (
      <>
        {mail.reason ? `${mail.reason}. ` : ""}Isi <Env name="SMTP_HOST" />, <Env name="SMTP_PORT" />,{" "}
        <Env name="SMTP_USER" />, <Env name="SMTP_PASS" />, dan <Env name="MAIL_FROM" /> di .env server, lalu
        restart.
      </>
    );
  }
  return <>SMTP terpasang: email pesanan dikirim lewat akun email sendiri.</>;
}

/**
 * Status konfigurasi pembayaran dan email dari environment server: hanya mode dan siap/belum + alasan.
 * Nilai kunci dan SMTP tidak pernah sampai ke sini. Plus URL notifikasi untuk dashboard Midtrans.
 */
export function ShopConfigCard({
  payment,
  mail,
  notificationUrl,
}: Pick<ShopSettingsPageData, "payment" | "mail" | "notificationUrl">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Status konfigurasi</CardTitle>
        <CardDescription>
          Kunci Midtrans dan akun SMTP diisi di file .env server, lalu server di-restart. Isinya tidak pernah
          ditampilkan di sini.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <StatusRow
          title={`Pembayaran: ${payment.ready ? "siap" : "belum siap"}`}
          ready={payment.ready}
          badge={payment.mode ? PAYMENT_MODE_LABELS[payment.mode] : "Belum diatur"}
        >
          {paymentNote(payment)}
        </StatusRow>

        <StatusRow
          title={`Email: ${mail.ready ? "siap" : "belum siap"}`}
          ready={mail.ready}
          badge={mail.mode === "mock" ? "Mode uji" : "SMTP"}
        >
          {mailNote(mail)}
        </StatusRow>

        <StatusRow
          title={`Email pemilik: ${mail.ownerEmailSet ? "terisi" : "belum diisi"}`}
          ready={mail.ownerEmailSet}
        >
          {mail.ownerEmailSet ? (
            <>
              Pemberitahuan pesanan dibayar dikirim ke alamat di <Env name="OWNER_EMAIL" />.
            </>
          ) : (
            <>
              Isi <Env name="OWNER_EMAIL" /> supaya kamu menerima email setiap ada pesanan dibayar.
            </>
          )}
        </StatusRow>

        <NotificationUrl url={notificationUrl} />
      </CardContent>
    </Card>
  );
}

function Env({ name }: { name: string }) {
  return <code className="font-mono text-caption break-all">{name}</code>;
}

function StatusRow({
  title,
  ready,
  badge,
  children,
}: {
  title: string;
  ready: boolean;
  badge?: string;
  children: React.ReactNode;
}) {
  const Icon = ready ? CircleCheck : TriangleAlert;
  return (
    <div className="flex items-start gap-3 rounded-card-nested bg-muted px-4 py-3 text-sm">
      <Icon className={cn("mt-0.5 size-4 shrink-0", ready ? "text-success" : "text-warning")} aria-hidden />
      <div className="grid min-w-0 gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-medium">{title}</p>
          {badge && (
            <Badge variant="outline" className="bg-card">
              {badge}
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

/** URL notifikasi pembayaran untuk dashboard Midtrans, dengan tombol salin. */
function NotificationUrl({ url }: { url: string }) {
  const reachable = isPublicHttpsUrl(url);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL notifikasi disalin");
    } catch {
      toast.error("Gagal menyalin. Pilih teks URL lalu salin manual.");
    }
  }

  return (
    <div className="grid gap-2 rounded-card-nested bg-muted px-4 py-3 text-sm">
      <p className="font-medium">URL notifikasi Midtrans</p>
      <p className="text-xs text-muted-foreground">
        Isi di dashboard Midtrans sebagai Payment Notification URL (Sandbox dan Production diatur
        masing-masing).
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 rounded-input bg-card px-3 py-2 font-mono text-xs break-all select-all">
          {url}
        </code>
        <Button type="button" variant="outline" size="sm" className="self-start sm:self-auto" onClick={copy}>
          <Copy />
          Salin
        </Button>
      </div>
      {!reachable && (
        <p className="text-xs text-muted-foreground">
          Alamat ini belum https publik, jadi Midtrans belum bisa mengirim notifikasi ke sini. Atur{" "}
          <Env name="SITE_URL" /> setelah situs online. Uji lokal tetap jalan: status pembayaran disinkronkan
          saat pembeli kembali ke halaman pesanan.
        </p>
      )}
    </div>
  );
}
