"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@prisma/client";
import { Check, Copy, LoaderCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { callAction } from "@/lib/action-client";
import { refreshOrderStatus } from "../checkout-actions";
import { shopCopy } from "../copy";
import { ORDER_STATUS_LABELS } from "../status";

const copy = shopCopy.order;

/**
 * "Cek status": sinkron ke Status API Midtrans (server membatasi per 10 detik), lalu muat ulang data
 * halaman. Tanpa polling otomatis. Status sama → info; berubah → halaman menampilkan status baru.
 */
export function RefreshStatusButton({
  token,
  status,
  variant = "secondary",
}: {
  token: string;
  status: OrderStatus;
  variant?: ButtonProps["variant"];
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const busy = checking || refreshing;

  async function check() {
    if (busy) return;
    setChecking(true);
    const result = await callAction(() => refreshOrderStatus(token));
    setChecking(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    if (result.data.status === status) toast.info(copy.statusUnchanged);
    else toast.success(copy.statusUpdated(ORDER_STATUS_LABELS[result.data.status]));
    startTransition(() => router.refresh());
  }

  return (
    <Button type="button" variant={variant} size="lg" onClick={check} disabled={busy} aria-busy={busy || undefined}>
      {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
      {busy ? copy.checking : copy.checkStatus}
    </Button>
  );
}

/**
 * Salin teks ke clipboard (tautan halaman ini, nomor resi). `value` kosong = salin URL halaman saat ini
 * (origin + path dari browser, supaya sama dengan alamat yang dibuka pembeli).
 */
export function CopyButton({
  value,
  label,
  copiedMessage,
  variant = "secondary",
  size = "lg",
}: {
  value?: string;
  label: string;
  copiedMessage: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}) {
  const [copied, setCopied] = useState(false);

  async function copyText() {
    try {
      // Tanpa query string: redirect "finish" Midtrans menambahkan order_id/transaction_status ke URL.
      await navigator.clipboard.writeText(value ?? `${window.location.origin}${window.location.pathname}`);
      setCopied(true);
      toast.success(copiedMessage);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(copy.copyFailed);
    }
  }

  return (
    <Button type="button" variant={variant} size={size} onClick={copyText}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {label}
    </Button>
  );
}
