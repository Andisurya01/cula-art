import { galleryCopy } from "../../copy";
import type { GalleryProfile } from "../../dto";
import { GalleryFooter } from "./gallery-footer";
import { GalleryHeader } from "./gallery-header";

/**
 * Kerangka Galeri: header, isi, footer. Dipakai layout (galeri) dan 404 global.
 * `shopEnabled` (Fase 8, dari `getGalleryShop()`): ikon keranjang di header dan tautan halaman hukum di
 * footer. Tanpa prop = toko dianggap nonaktif.
 */
export function GalleryShell({
  profile,
  shopEnabled = false,
  children,
}: {
  profile: GalleryProfile;
  shopEnabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#konten"
        className="sr-only z-50 rounded-button bg-primary px-4 py-2 text-body-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {galleryCopy.nav.skipToContent}
      </a>
      <GalleryHeader profile={profile} shopEnabled={shopEnabled} />
      <main id="konten" className="flex-1">
        {children}
      </main>
      <GalleryFooter profile={profile} shopEnabled={shopEnabled} />
    </div>
  );
}
