import { ArrowLink } from "@/components/design/arrow-link";
import { TwoToneHeading } from "@/components/design/two-tone-heading";
import { motionIndex } from "@/components/motion/motion-utils";
import { galleryContainer } from "@/features/gallery/components/section-heading";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { legalCopy } from "../copy";
import { LegalMetaRow } from "./legal-view";

const copy = legalCopy.unavailable;

/**
 * Halaman hukum publik yang masih punya penanda `[ISI: …]` (keputusan pengguna 3 Des 2026): hanya judul,
 * satu kalimat, dan ajakan menghubungi lewat halaman Tentang. Isi draf tidak pernah dikirim ke publik;
 * pemilik meninjaunya di pratinjau Studio.
 */
export function LegalUnavailable({ title }: { title: string }) {
  return (
    <div className={cn(galleryContainer, "pt-8 sm:pt-12 lg:pt-16")}>
      <header className="grid gap-6 lg:gap-8">
        <LegalMetaRow />
        <TwoToneHeading
          as="h1"
          level="h1"
          first={title}
          second={copy.second}
          reveal="load"
          revealDelay={1}
          className="max-w-4xl wrap-break-word"
        />
        <p className="max-w-prose text-body-lg text-pretty text-muted-foreground motion-enter" style={motionIndex(3)}>
          {copy.body}
        </p>
        <div className="flex flex-wrap gap-2 motion-enter" style={motionIndex(4)}>
          <ArrowLink href={routes.gallery.about} size="lg">
            {copy.contact}
          </ArrowLink>
          <ArrowLink href={routes.gallery.catalog} variant="secondary" size="lg">
            {copy.catalog}
          </ArrowLink>
        </div>
      </header>
    </div>
  );
}
