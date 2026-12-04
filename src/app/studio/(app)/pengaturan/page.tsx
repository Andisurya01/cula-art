import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { getAiSettingsPageData } from "@/features/ai/queries";
import { requireAdmin } from "@/features/auth/dal";
import { getAccountSecurity } from "@/features/auth/queries";
import { SettingsTabs } from "@/features/settings/components/settings-tabs";
import { getSettingsPageData, getShopSettingsPageData } from "@/features/settings/queries";
import { parseSettingsTab } from "@/features/settings/utils";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireAdmin();
  const [data, ai, account, shop, params] = await Promise.all([
    getSettingsPageData(),
    getAiSettingsPageData(),
    getAccountSecurity(session),
    getShopSettingsPageData(),
    searchParams,
  ]);

  return (
    <>
      <PageHeader
        title="Pengaturan"
        description="Pilar, format, hook, checklist, jadwal, bobot skor, profil publik Galeri, toko dan zona ongkir, Panduan AI, akun dan keamanan, serta ekspor data."
      />
      <SettingsTabs
        data={data}
        ai={ai}
        account={account}
        shop={shop}
        initialTab={parseSettingsTab(params.tab)}
      />
    </>
  );
}
