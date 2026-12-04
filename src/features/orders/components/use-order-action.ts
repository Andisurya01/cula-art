"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";
import { callAction } from "@/lib/action-client";
import type { OrderActionData } from "../rules";

/**
 * Jalankan satu Server Action pesanan: pending bersama (semua tombol nonaktif selama berjalan), gagal →
 * toast berisi pesan dari fondasi, lalu halaman disegarkan (juga saat gagal: status mungkin sudah
 * berubah di tab lain, dan email gagal tetap tercatat di linimasa).
 */
export function useOrderAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run<T>(action: () => Promise<ActionResult<T>>, onSuccess: (data: T) => void) {
    startTransition(async () => {
      const result = await callAction(action);
      if (result.ok) onSuccess(result.data);
      else toast.error(result.error);
      router.refresh();
    });
  }

  return { pending, run };
}

/** Toast hasil aksi status; status tidak berubah = sudah diubah di tab lain atau oleh notifikasi pembayaran. */
export function successToast(data: OrderActionData, message: string) {
  if (data.changed) toast.success(message);
  else toast.info("Pesanan sudah berubah sebelumnya. Halaman diperbarui.");
}
