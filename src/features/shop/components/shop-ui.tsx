// Potongan tampilan bersama halaman belanja (tanpa hook, aman di Server dan Client Component):
// kepala halaman, kartu, penanda mode uji, pemberitahuan, thumbnail karya, dan baris angka.

import Image from "next/image";
import { FlaskConical, ImageOff, Info, TriangleAlert } from "lucide-react";
import type { UnbuyableReason } from "../rules";
import { ArrowLink } from "@/components/design/arrow-link";
import { SectionLabel } from "@/components/design/section-label";
import { TwoToneHeading } from "@/components/design/two-tone-heading";
import { motionIndex } from "@/components/motion/motion-utils";
import { Badge } from "@/components/ui/badge";
import { galleryContainer } from "@/features/gallery/components/section-heading";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";

/** Wadah halaman belanja (lebar Galeri, jarak atas sama dengan katalog). */
export const shopPage = cn(galleryContainer, "pt-8 pb-16 sm:pt-12 lg:pt-16");

/** Kartu permukaan Galeri (sama dengan kartu info detail karya). */
export const shopCard = "rounded-card bg-card p-4 text-card-foreground ring-1 ring-border/70 sm:p-5";

/** Kepala halaman: label kecil, judul h1 dua warna, dan paragraf pengantar opsional. */
export function ShopPageHeader({
  id,
  eyebrow,
  first,
  second,
  intro,
  badge,
}: {
  id: string;
  eyebrow: string;
  first: string;
  second?: string;
  intro?: React.ReactNode;
  /** Mis. penanda mode uji, di samping label. */
  badge?: React.ReactNode;
}) {
  return (
    <header className="mb-10 grid gap-6 sm:mb-12 lg:grid-cols-12 lg:items-end lg:gap-10">
      <div className="grid gap-6 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 motion-enter-fade">
          <SectionLabel>{eyebrow}</SectionLabel>
          {badge}
        </div>
        <TwoToneHeading id={id} as="h1" level="h1" first={first} second={second} reveal="load" revealDelay={1} className="wrap-break-word" />
      </div>
      {intro && (
        <p
          className="max-w-md text-body-lg text-pretty text-muted-foreground motion-enter-fade lg:col-span-4 lg:justify-self-end"
          style={motionIndex(3)}
        >
          {intro}
        </p>
      )}
    </header>
  );
}

/** "Mode uji, tanpa uang sungguhan" (PAYMENT_MOCK=1). */
export function TestModeBadge({ className }: { className?: string }) {
  return (
    <Badge variant="warning" className={className}>
      <FlaskConical aria-hidden="true" />
      {shopCopy.common.testMode}
    </Badge>
  );
}

/**
 * Pemberitahuan di dalam alur belanja (toko tutup, ongkir belum tersedia, karya berubah). `warning`
 * = perlu tindakan; `info` = keterangan. Teks tetap warna teks (kontras penuh), ikon berwarna status.
 */
export function ShopNotice({
  tone = "info",
  title,
  children,
  actions,
  id,
  className,
  role,
}: {
  tone?: "info" | "warning";
  title?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  id?: string;
  className?: string;
  role?: "status" | "alert";
}) {
  const Icon = tone === "warning" ? TriangleAlert : Info;
  return (
    <div
      id={id}
      role={role}
      className={cn(
        "grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-card-nested px-4 py-3 text-body-sm",
        tone === "warning" ? "bg-warning/10 ring-1 ring-warning/30" : "bg-muted",
        className,
      )}
    >
      <Icon aria-hidden="true" className={cn("mt-0.5 size-4", tone === "warning" ? "text-warning" : "text-muted-foreground")} />
      <div className="grid min-w-0 gap-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-pretty">{children}</div>}
        {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Pil "Hubungi kami" ke halaman Tentang (kontak WhatsApp/email ada di sana). */
export function ContactLink({ variant = "secondary" }: { variant?: "default" | "secondary" }) {
  return (
    <ArrowLink href={routes.gallery.about} variant={variant}>
      {shopCopy.common.contact}
    </ArrowLink>
  );
}

/**
 * Foto kecil karya (4:5, radius gambar token). Dekoratif (`alt=""`): judul karya selalu tampil di
 * sebelahnya. `sizes` = lebar tampil terbesar.
 */
export function ArtworkThumb({
  src,
  sizes,
  className,
  muted = false,
}: {
  src: string | null | undefined;
  sizes: string;
  className?: string;
  /** Karya yang tidak ikut checkout: sedikit diredupkan. */
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex aspect-[4/5] shrink-0 items-center justify-center overflow-hidden rounded-image bg-muted text-muted-foreground",
        className,
      )}
    >
      {src ? (
        <Image src={src} alt="" fill sizes={sizes} className={cn("object-cover", muted && "opacity-60")} />
      ) : (
        <ImageOff className="size-5" aria-hidden="true" />
      )}
    </div>
  );
}

/** Warna badge alasan karya tidak bisa dibeli. */
export const UNBUYABLE_TONE: Record<UnbuyableReason, "warning" | "destructive" | "secondary"> = {
  reserved: "warning",
  sold: "destructive",
  shop_closed: "secondary",
  unavailable: "secondary",
  not_found: "secondary",
};

/** Baris angka di ringkasan (`<dt>`/`<dd>` di dalam `<dl>`). */
export function AmountRow({
  label,
  value,
  emphasis = false,
  muted = false,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  emphasis?: boolean;
  muted?: boolean;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", emphasis ? "pt-1" : "text-body-sm")}>
      <dt className={cn("min-w-0", emphasis ? "font-medium" : "text-muted-foreground")}>{label}</dt>
      <dd
        className={cn(
          "shrink-0 text-right tabular-nums",
          emphasis ? "font-heading text-h5" : "font-medium",
          muted && "font-normal text-muted-foreground",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
