"use client";

import { useState } from "react";
import { CircleCheck, Plus, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPriceIdr } from "@/features/gallery/format";
import { duplicateProvinces } from "@/features/shop/pricing";
import { PROVINCES, provinceName } from "@/features/shop/provinces";
import { cn } from "@/lib/utils";
import type { ShippingZoneRow } from "../../queries";
import { deleteShippingZone, moveShippingZone, setShippingZoneActive } from "../../actions";
import { sortProvinceCodes } from "../../schema";
import { uncoveredProvinces } from "../../utils";
import { RowActions } from "../row-actions";
import { useRunAction } from "../use-run-action";
import { ShippingZoneDialog } from "./shipping-zone-dialog";

type DialogState = { zone: ShippingZoneRow | null } | null;

/** Tarif ongkir untuk tampilan: 0 = gratis ongkir. */
function feeLabel(feeIdr: number): string {
  return feeIdr === 0 ? "Gratis ongkir" : formatPriceIdr(feeIdr);
}

/**
 * Zona ongkir (S8): daftar dengan urutan, ubah, aktif/nonaktif, dan hapus; di bawahnya provinsi yang
 * belum masuk zona aktif mana pun (pembeli dari sana tidak bisa checkout).
 */
export function ShippingZonesCard({ zones }: { zones: ShippingZoneRow[] }) {
  const { pending, run } = useRunAction();
  const [dialog, setDialog] = useState<DialogState>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Zona ongkir</CardTitle>
        <CardDescription>
          Ongkir tetap per pesanan (bukan per karya) menurut provinsi tujuan. Satu provinsi hanya boleh ada di
          satu zona aktif. Urutan zona dipakai di checkout.
        </CardDescription>
        <CardAction>
          <Button type="button" size="sm" onClick={() => setDialog({ zone: null })}>
            <Plus />
            Zona
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3">
        {zones.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada zona. Tambah minimal satu zona supaya pembeli bisa checkout.
          </p>
        ) : (
          <ul className="divide-y rounded-card-nested border">
            {zones.map((zone, index) => (
              <li key={zone.id} className="flex min-h-14 items-center gap-3 py-2.5 pr-2 pl-4">
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <p
                      className={cn(
                        "min-w-0 truncate text-sm font-medium",
                        !zone.isActive && "text-muted-foreground line-through",
                      )}
                    >
                      {zone.name}
                    </p>
                    {!zone.isActive && <Badge variant="secondary">Nonaktif</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground tabular-nums">{feeLabel(zone.feeIdr)}</span>
                    {" · "}
                    {zone.provinces.length} provinsi
                  </p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {sortProvinceCodes(zone.provinces).map(provinceName).join(", ")}
                  </p>
                </div>
                <RowActions
                  itemName={zone.name}
                  isActive={zone.isActive}
                  usageCount={0}
                  isFirst={index === 0}
                  isLast={index === zones.length - 1}
                  disabled={pending}
                  deleteDescription="Pesanan lama tetap menyimpan nama zona dan ongkirnya, jadi tidak ada yang berubah. Provinsinya tidak bisa checkout lagi sampai masuk zona aktif lain."
                  onMove={(direction) => run(() => moveShippingZone({ id: zone.id, direction }))}
                  onEdit={() => setDialog({ zone })}
                  onToggleActive={() =>
                    run(() => setShippingZoneActive({ id: zone.id, isActive: !zone.isActive }), {
                      success: zone.isActive ? "Zona dinonaktifkan" : "Zona diaktifkan",
                    })
                  }
                  onDelete={() =>
                    run(() => deleteShippingZone({ id: zone.id }), { success: `Zona "${zone.name}" dihapus` })
                  }
                />
              </li>
            ))}
          </ul>
        )}

        <CoverageNote zones={zones} />
      </CardContent>

      {dialog && <ShippingZoneDialog zone={dialog.zone} zones={zones} onClose={() => setDialog(null)} />}
    </Card>
  );
}

/** Provinsi tanpa zona aktif (tidak bisa checkout), dan bentrok lama antarzona aktif jika ada. */
function CoverageNote({ zones }: { zones: readonly ShippingZoneRow[] }) {
  const uncovered = uncoveredProvinces(zones);
  const duplicates = sortProvinceCodes(duplicateProvinces(zones));
  const hasActive = zones.some((zone) => zone.isActive);

  return (
    <>
      {duplicates.length > 0 && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>Provinsi ada di lebih dari satu zona aktif</AlertTitle>
          <AlertDescription>
            {duplicates.map(provinceName).join(", ")}. Checkout memakai zona yang paling atas; rapikan dengan
            mengubah salah satu zona.
          </AlertDescription>
        </Alert>
      )}
      {uncovered.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CircleCheck className="size-4 shrink-0 text-success" aria-hidden />
          Semua {PROVINCES.length} provinsi sudah masuk zona aktif.
        </p>
      ) : (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertTitle>
            {hasActive
              ? `${uncovered.length} provinsi belum masuk zona aktif`
              : "Belum ada zona aktif: pembeli dari semua provinsi tidak bisa checkout"}
          </AlertTitle>
          {hasActive && (
            <AlertDescription>
              Pembeli dari provinsi ini tidak bisa checkout dan diminta menghubungi kamu:{" "}
              {uncovered.map((province) => province.name).join(", ")}.
            </AlertDescription>
          )}
        </Alert>
      )}
    </>
  );
}
