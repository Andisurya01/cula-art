"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** "Salin alamat": blok siap tempel ke form kurir (nama, WA, alamat, kecamatan, kota, provinsi, kode pos). */
export function CopyAddressButton({ text }: { text: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Alamat disalin");
    } catch {
      toast.error("Gagal menyalin. Pilih teks alamat lalu salin manual.");
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy}>
      <Copy />
      Salin alamat
    </Button>
  );
}
