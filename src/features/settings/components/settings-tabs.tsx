"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AccountSecurity } from "@/features/auth/components/account-security";
import type { AccountSecurity as AccountSecurityData } from "@/features/auth/queries";
import type { AiSettingsPageData } from "@/features/ai/queries";
import { ExportTab } from "@/features/export/components/export-tab";
import { routes } from "@/lib/routes";
import type { SettingsPageData, ShopSettingsPageData } from "../queries";
import { DEFAULT_SETTINGS_TAB, type SettingsTab } from "../utils";
import { AiGuideTab } from "./ai-guide/ai-guide-tab";
import { FollowerTargetCard } from "./follower-target-card";
import { GeneralSettingsCard } from "./general-settings-card";
import { PillarCard } from "./pillar-card";
import { PostingSlotsCard } from "./posting-slots-card";
import { ProfilePhotoCard } from "./profile-photo-card";
import { PublicProfileForm } from "./public-profile-form";
import { ScoreWeightsCard } from "./score-weights-card";
import { ShopTab } from "./shop/shop-tab";
import { SimpleListCard } from "./simple-list-card";

/**
 * Pengaturan dibagi per tab (pil); daftar tab bisa digeser horizontal di HP. Tab awal dari `?tab=`
 * (`routes.studio.settingsTab`); ganti tab memperbarui URL tanpa request (muat ulang / bagikan tetap di
 * tab yang sama).
 */
export function SettingsTabs({
  data,
  ai,
  account,
  shop,
  initialTab,
}: {
  data: SettingsPageData;
  ai: AiSettingsPageData;
  account: AccountSecurityData;
  shop: ShopSettingsPageData;
  initialTab: SettingsTab;
}) {
  const { settings } = data;

  function syncUrl(tab: string) {
    const href = tab === DEFAULT_SETTINGS_TAB ? routes.studio.settings : routes.studio.settingsTab(tab);
    window.history.replaceState(null, "", href);
  }

  return (
    <Tabs defaultValue={initialTab} onValueChange={syncUrl} className="gap-4">
      {/* HP: satu baris pil yang bisa digeser (tanpa overflow halaman); desktop: pil membungkus ke baris baru. */}
      <div className="-mx-4 -my-1 overflow-x-auto px-4 py-1 md:mx-0 md:overflow-visible md:px-0">
        <TabsList variant="pill" aria-label="Bagian pengaturan" className="w-max flex-nowrap md:w-full md:flex-wrap">
          <TabsTrigger value="pilar">Pilar</TabsTrigger>
          <TabsTrigger value="format">Format & Hook</TabsTrigger>
          <TabsTrigger value="checklist">Checklist</TabsTrigger>
          <TabsTrigger value="jadwal">Jadwal</TabsTrigger>
          <TabsTrigger value="skor">Skor</TabsTrigger>
          <TabsTrigger value="profil">Profil publik</TabsTrigger>
          <TabsTrigger value="toko">Toko</TabsTrigger>
          <TabsTrigger value="ai">Panduan AI</TabsTrigger>
          <TabsTrigger value="keamanan">Akun & keamanan</TabsTrigger>
          <TabsTrigger value="ekspor">Ekspor</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="pilar">
        <PillarCard pillars={data.pillars} />
      </TabsContent>

      <TabsContent value="format" className="grid gap-4 md:grid-cols-2 md:items-start">
        <SimpleListCard
          kind="format"
          title="Format"
          description="Bentuk video, mis. Time-lapse atau Before/After."
          placeholder="Format baru"
          items={data.formats}
        />
        <SimpleListCard
          kind="hookType"
          title="Tipe hook"
          description="Jenis pembuka 3 detik pertama."
          placeholder="Tipe hook baru"
          items={data.hookTypes}
        />
      </TabsContent>

      <TabsContent value="checklist">
        <SimpleListCard
          kind="checklist"
          title="Checklist produksi"
          description="Disalin ke setiap konten baru. Perubahan tidak mengubah checklist konten yang sudah ada."
          placeholder="Item checklist baru"
          items={data.checklist}
          showUsage={false}
        />
      </TabsContent>

      <TabsContent value="jadwal" className="grid gap-4">
        <GeneralSettingsCard weeklyPostTarget={settings.weeklyPostTarget} />
        <PostingSlotsCard slots={settings.postingSlots} />
        <FollowerTargetCard target={settings.followerTarget} />
      </TabsContent>

      <TabsContent value="skor">
        <ScoreWeightsCard weights={settings.scoreWeights} />
      </TabsContent>

      <TabsContent value="profil" className="grid max-w-3xl gap-4">
        <ProfilePhotoCard avatarKey={settings.profile.avatarKey} />
        <PublicProfileForm profile={settings.profile} />
      </TabsContent>

      <TabsContent value="toko" className="grid max-w-3xl gap-4">
        <ShopTab data={shop} />
      </TabsContent>

      <TabsContent value="ai" className="grid max-w-3xl gap-4">
        <AiGuideTab data={ai} pillars={data.pillars} />
      </TabsContent>

      <TabsContent value="keamanan">
        <AccountSecurity data={account} />
      </TabsContent>

      <TabsContent value="ekspor" className="grid max-w-3xl gap-4">
        <ExportTab />
      </TabsContent>
    </Tabs>
  );
}
