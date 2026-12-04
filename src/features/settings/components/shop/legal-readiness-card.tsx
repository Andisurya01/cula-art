"use client";

import Link from "next/link";
import { CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ShopSettingsPageData } from "../../queries";
import { legalPageStatus } from "../../utils";

/**
 * Kesiapan halaman hukum (keputusan 3 Des 2026): selama masih ada penanda `[ISI: …]`, halaman publiknya
 * tampil "belum tersedia" dan toko tidak bisa dinyalakan. Per halaman: status, pratinjau draf di Studio,
 * dan halaman publik.
 */
export function LegalReadinessCard({ pages }: { pages: ShopSettingsPageData["legal"] }) {
  const ready = pages.every((page) => page.placeholders === 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Halaman hukum</CardTitle>
        <CardDescription>
          {ready
            ? "Ketiga halaman sudah lengkap dan tampil untuk publik."
            : "Toko baru bisa dinyalakan setelah semua penanda [ISI: …] terisi. Kontak di Profil publik yang kosong juga dihitung sebagai isian."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2">
          {pages.map((page) => {
            const pageReady = page.placeholders === 0;
            const Icon = pageReady ? CircleCheck : TriangleAlert;
            return (
              <li
                key={page.key}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card-nested bg-muted px-4 py-3 text-sm"
              >
                <Icon
                  className={cn("size-4 shrink-0", pageReady ? "text-success" : "text-warning")}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 font-medium">{page.label}</span>
                <Badge variant={pageReady ? "success" : "warning"}>{legalPageStatus(page.placeholders)}</Badge>
                <span className="flex w-full gap-1 sm:w-auto">
                  <Button asChild variant="outline" size="xs">
                    <Link href={page.previewHref}>Pratinjau</Link>
                  </Button>
                  <Button asChild variant="ghost" size="xs">
                    <a href={page.href} target="_blank" rel="noopener noreferrer">
                      Halaman publik
                      <ExternalLink aria-hidden />
                      <span className="sr-only">(tab baru)</span>
                    </a>
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
