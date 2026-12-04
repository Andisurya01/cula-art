"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ShippingZoneRow } from "../../queries";
import { createShippingZone, updateShippingZone } from "../../actions";
import {
  shippingZoneInputSchema,
  ZONE_LIMITS,
  type ShippingZoneFormInput,
  type ShippingZoneValues,
} from "../../schema";
import { feeInputValue, NEW_ZONE_ID, provinceOwners, zoneConflictMessage, zoneConflicts } from "../../utils";
import { GuideField } from "../ai-guide/guide-field";
import { useRunAction } from "../use-run-action";
import { ProvincePicker } from "./province-picker";

const EMPTY: ShippingZoneFormInput = { name: "", feeIdr: "", provinces: [], isActive: true };

function toFormValues(zone: ShippingZoneRow | null): ShippingZoneFormInput {
  if (!zone) return EMPTY;
  return { name: zone.name, feeIdr: feeInputValue(zone.feeIdr), provinces: zone.provinces, isActive: zone.isActive };
}

/**
 * Dialog tambah/ubah zona ongkir. `zone = null` → mode tambah. Parent me-mount dialog hanya saat dibuka,
 * jadi `defaultValues` selalu segar. Bentrok provinsi langsung diperingatkan; server tetap memeriksa ulang.
 */
export function ShippingZoneDialog({
  zone,
  zones,
  onClose,
}: {
  zone: ShippingZoneRow | null;
  zones: readonly ShippingZoneRow[];
  onClose: () => void;
}) {
  const { pending, run } = useRunAction();
  const form = useForm<ShippingZoneFormInput, unknown, ShippingZoneValues>({
    resolver: zodResolver(shippingZoneInputSchema),
    defaultValues: toFormValues(zone),
  });
  const { control, register } = form;
  const { errors } = form.formState;
  const [provinces, isActive] = useWatch({ control, name: ["provinces", "isActive"] });
  const zoneId = zone?.id ?? NEW_ZONE_ID;
  const conflicts = zoneConflicts(zones, { id: zoneId, name: "", provinces: provinces ?? [], isActive });
  const owners = provinceOwners(zones, zoneId);

  const onSubmit = form.handleSubmit((values) => {
    run(() => (zone ? updateShippingZone({ id: zone.id, ...values }) : createShippingZone(values)), {
      success: zone ? "Zona diperbarui" : "Zona ditambahkan",
      onOk: onClose,
      onError: (fieldErrors) => {
        for (const field of ["name", "feeIdr", "provinces"] as const) {
          const message = fieldErrors?.[field]?.[0];
          if (message) form.setError(field, { type: "server", message });
        }
      },
    });
  });

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={onSubmit} noValidate className="grid min-w-0 gap-4">
          <DialogHeader>
            <DialogTitle>{zone ? "Ubah zona ongkir" : "Zona ongkir baru"}</DialogTitle>
            <DialogDescription>
              Tarif tetap per pesanan untuk pembeli dari provinsi yang dipilih, berapa pun jumlah karyanya.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <GuideField
              id="zone-name"
              label="Nama zona"
              error={errors.name?.message}
              hint="Tampil di checkout dan tersimpan di pesanan, mis. Jawa atau Luar Jawa."
            >
              <Input
                id="zone-name"
                autoComplete="off"
                maxLength={ZONE_LIMITS.name}
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </GuideField>
            <GuideField
              id="zone-fee"
              label="Tarif per pesanan"
              error={errors.feeIdr?.message}
              hint="Rupiah bulat, mis. 25.000. Isi 0 untuk gratis ongkir."
            >
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground" aria-hidden>
                  Rp
                </span>
                <Input
                  id="zone-fee"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="25.000"
                  aria-invalid={!!errors.feeIdr}
                  {...register("feeIdr")}
                />
              </div>
            </GuideField>
          </div>

          <div className="flex items-start justify-between gap-4 rounded-card-nested border px-4 py-3">
            <div className="grid gap-1">
              <Label htmlFor="zone-active">Zona aktif</Label>
              <p className="text-xs text-muted-foreground">
                Zona nonaktif tidak dipakai checkout dan boleh memuat provinsi yang sudah ada di zona lain.
              </p>
            </div>
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="zone-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
          </div>

          <Controller
            control={control}
            name="provinces"
            render={({ field, fieldState }) => (
              <ProvincePicker
                value={field.value ?? []}
                onChange={field.onChange}
                owners={owners}
                error={fieldState.error?.message}
              />
            )}
          />

          {conflicts.length > 0 && (
            <Alert variant="warning">
              <TriangleAlert />
              <AlertDescription className="text-foreground">{zoneConflictMessage(conflicts)}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
