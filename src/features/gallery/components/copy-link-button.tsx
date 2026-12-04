"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { galleryCopy } from "../copy";

/**
 * Pil "Bagikan": menyalin URL karya ke clipboard + toast. Pembaca layar mendengar "Bagikan (salin
 * tautan)". Nonaktif di pratinjau Studio.
 */
export function CopyLinkButton({
  url,
  disabled = false,
  variant = "secondary",
  className,
}: {
  url: string;
  disabled?: boolean;
  /** Fase 8: `outline` saat tombol beli tampil di atasnya (aksi lain jadi lebih tenang). */
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(galleryCopy.share.copied);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(galleryCopy.share.copyFailed);
    }
  }

  return (
    <Button type="button" variant={variant} size="lg" onClick={copy} disabled={disabled} className={className}>
      {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
      {galleryCopy.share.button}
      <span className="sr-only">{` ${galleryCopy.share.buttonHint}`}</span>
    </Button>
  );
}
