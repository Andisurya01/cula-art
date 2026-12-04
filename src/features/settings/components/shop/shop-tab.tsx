"use client";

import type { ShopSettingsPageData } from "../../queries";
import { LegalReadinessCard } from "./legal-readiness-card";
import { ShippingZonesCard } from "./shipping-zones-card";
import { ShopConfigCard } from "./shop-config-card";
import { ShopStatusCard } from "./shop-status-card";

/**
 * Tab "Toko" (Fase 8): toko aktif + batas bayar, kesiapan halaman hukum (syarat menyalakan toko), zona
 * ongkir, lalu status konfigurasi pembayaran/email.
 */
export function ShopTab({ data }: { data: ShopSettingsPageData }) {
  return (
    <>
      <ShopStatusCard
        enabled={data.enabled}
        paymentWindowMin={data.paymentWindowMin}
        payment={data.payment}
        mail={data.mail}
        activeZoneCount={data.zones.filter((zone) => zone.isActive).length}
        legalReady={data.legal.every((page) => page.placeholders === 0)}
      />
      <LegalReadinessCard pages={data.legal} />
      <ShippingZonesCard zones={data.zones} />
      <ShopConfigCard payment={data.payment} mail={data.mail} notificationUrl={data.notificationUrl} />
    </>
  );
}
