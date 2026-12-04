"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ShopSettingsPageData } from "../../queries";
import { updateShopSettings } from "../../actions";
import {
  PAYMENT_WINDOW_LIMITS,
  shopSettingsSchema,
  type ShopSettingsInput,
  type ShopSettingsValues,
} from "../../schema";
import { formatMinutes } from "../../utils";
import { GuideField } from "../ai-guide/guide-field";
import { useRunAction } from "../use-run-action";

/**
 * Toko aktif/nonaktif dan batas waktu bayar. Toko boleh dinyalakan walau pembayaran, email, atau zona
 * belum siap; peringatannya tampil selama sakelar menyala, supaya jelas apa yang akan ditolak checkout.
 * Selama halaman hukum belum lengkap, sakelar tidak bisa dinyalakan (server juga menolak); mematikan
 * toko yang sudah aktif selalu bisa.
 */
export function ShopStatusCard({
  enabled,
  paymentWindowMin,
  payment,
  mail,
  activeZoneCount,
  legalReady,
}: Pick<ShopSettingsPageData, "enabled" | "paymentWindowMin" | "payment" | "mail"> & {
  activeZoneCount: number;
  legalReady: boolean;
}) {
  const { pending, run } = useRunAction();
  const form = useForm<ShopSettingsInput, unknown, ShopSettingsValues>({
    resolver: zodResolver(shopSettingsSchema),
    defaultValues: { shopEnabled: enabled, paymentWindowMin },
  });
  const { control, register } = form;
  const { errors, isDirty } = form.formState;
  const [shopEnabled, windowMin] = useWatch({ control, name: ["shopEnabled", "paymentWindowMin"] });

  const onSubmit = form.handleSubmit((values) => {
    run(() => updateShopSettings(values), {
      success: values.shopEnabled ? "Pengaturan toko disimpan. Toko aktif." : "Pengaturan toko disimpan. Toko nonaktif.",
      onOk: () => form.reset(values),
      // Server menolak menyalakan toko selama halaman hukum belum lengkap: pesan juga tampil di bawah sakelar.
      onError: (fieldErrors) => {
        const message = fieldErrors?.shopEnabled?.[0];
        if (message) form.setError("shopEnabled", { type: "server", message });
      },
    });
  });
  const lockedOff = !legalReady && !shopEnabled;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Toko</CardTitle>
        <CardDescription>
          Saat nonaktif, karya tidak bisa dibeli: tombol Beli hilang dan checkout ditolak. Pengunjung tetap
          bisa bertanya lewat tombol &quot;Tanya karya ini&quot;.
        </CardDescription>
        <CardAction>
          <Badge variant={enabled ? "success" : "secondary"}>{enabled ? "Aktif" : "Nonaktif"}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <div className="flex items-start justify-between gap-4 rounded-card-nested border px-4 py-3">
            <div className="grid gap-1">
              <Label htmlFor="shop-enabled">Toko aktif</Label>
              <p id="shop-enabled-note" className="text-xs text-muted-foreground">
                {lockedOff
                  ? "Belum bisa dinyalakan: halaman hukum masih berisi penanda [ISI: …]. Lihat kartu Halaman hukum di bawah."
                  : "Karya yang Terbit, Tersedia, menampilkan harga, dan berharga di atas 0 bisa dibeli dari Galeri."}
              </p>
            </div>
            <Controller
              control={control}
              name="shopEnabled"
              render={({ field }) => (
                <Switch
                  id="shop-enabled"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  disabled={lockedOff}
                  aria-describedby="shop-enabled-note"
                />
              )}
            />
          </div>
          {errors.shopEnabled && <p className="text-xs text-destructive">{errors.shopEnabled.message}</p>}

          {shopEnabled && (
            <ReadinessWarnings
              payment={payment}
              mail={mail}
              activeZoneCount={activeZoneCount}
              legalReady={legalReady}
            />
          )}

          <GuideField
            id="shop-payment-window"
            label="Batas waktu bayar (menit)"
            error={errors.paymentWindowMin?.message}
            hint={
              <>
                {PAYMENT_WINDOW_LIMITS.min}-1.440 menit. Angka yang sama menjadi batas halaman bayar Midtrans
                dan lama karya berstatus Dipesan: pesanan yang belum dibayar sampai batas ini kedaluwarsa, lalu
                karyanya kembali Tersedia. Berlaku untuk pesanan baru.
              </>
            }
          >
            <div className="flex items-center gap-2">
              <Input
                id="shop-payment-window"
                type="number"
                inputMode="numeric"
                min={PAYMENT_WINDOW_LIMITS.min}
                max={PAYMENT_WINDOW_LIMITS.max}
                step={1}
                className="w-28"
                aria-invalid={!!errors.paymentWindowMin}
                {...register("paymentWindowMin", { valueAsNumber: true })}
              />
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {formatMinutes(Number(windowMin))}
              </span>
            </div>
          </GuideField>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending || !isDirty}>
              {pending ? "Menyimpan…" : "Simpan"}
            </Button>
            {isDirty && !pending && (
              <Button type="button" variant="ghost" onClick={() => form.reset()}>
                Batalkan perubahan
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

/** Apa yang belum siap saat toko menyala, dan akibatnya bagi pembeli. */
function ReadinessWarnings({
  payment,
  mail,
  activeZoneCount,
  legalReady,
}: Pick<ShopSettingsPageData, "payment" | "mail"> & { activeZoneCount: number; legalReady: boolean }) {
  const items: { title: string; body: React.ReactNode }[] = [];
  if (!legalReady) {
    items.push({
      title: "Halaman hukum belum lengkap",
      body: (
        <>
          Halaman yang masih berisi penanda [ISI: …] tampil &quot;belum tersedia&quot; untuk pembeli. Toko yang
          sudah aktif tetap berjalan, tapi setelah dimatikan baru bisa dinyalakan lagi saat semua halaman lengkap.
        </>
      ),
    });
  }
  if (!payment.ready) {
    items.push({
      title: "Pembayaran belum siap: checkout akan menolak semua pesanan",
      body: (
        <>
          Pembeli melihat pesan &quot;Pembayaran online belum tersedia&quot; sampai pembayaran siap.
          {payment.reason && <> Alasan: {payment.reason}.</>} Lihat Status konfigurasi di bawah.
        </>
      ),
    });
  } else if (payment.mode === "mock" || payment.mode === "sandbox") {
    items.push({
      title: payment.mode === "mock" ? "Pembayaran mode uji" : "Pembayaran mode Sandbox",
      body: (
        <>
          Pembayaran hanya simulasi, tanpa uang sungguhan. Cocok untuk uji, jangan dipakai untuk berjualan di
          situs online.
        </>
      ),
    });
  }
  if (activeZoneCount === 0) {
    items.push({
      title: "Belum ada zona ongkir aktif: checkout akan menolak semua pembeli",
      body: <>Pembeli diminta menghubungi kamu. Tambah zona di kartu Zona ongkir.</>,
    });
  }
  if (!mail.ready) {
    items.push({
      title: "Email belum siap",
      body: (
        <>
          Pesanan tetap bisa dibuat, tapi email ke pembeli dan ke kamu gagal terkirim (tercatat di linimasa
          pesanan dan bisa dikirim ulang dari menu Pesanan).{mail.reason && <> Alasan: {mail.reason}.</>}
        </>
      ),
    });
  }
  if (items.length === 0) return null;

  return (
    <div className="grid gap-2">
      {items.map((item) => (
        <Alert key={item.title} variant="warning">
          <TriangleAlert />
          <AlertTitle>{item.title}</AlertTitle>
          <AlertDescription>{item.body}</AlertDescription>
        </Alert>
      ))}
    </div>
  );
}
