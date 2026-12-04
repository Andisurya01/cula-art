"use client";

import { useEffect, useRef } from "react";
import { LoaderCircle } from "lucide-react";
import { ArrowLink } from "@/components/design/arrow-link";
import { TwoToneHeading } from "@/components/design/two-tone-heading";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { shopCopy } from "../copy";
import { shopCard } from "./shop-ui";

const copy = shopCopy.checkout;

/**
 * Pesanan sudah dibuat dan browser sedang berpindah ke halaman bayar (Midtrans atau tiruan). Cadangan
 * jika perpindahan tertahan: tombol halaman bayar + tautan status pesanan. Fokus pindah ke panel ini.
 */
export function OrderPlaced({ code, paymentUrl, statusUrl }: { code: string; paymentUrl: string; statusUrl: string }) {
  const headingRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby="pesanan-dibuat" className={cn(shopCard, "grid max-w-2xl justify-items-start gap-5 py-8 sm:p-10")}>
      <LoaderCircle aria-hidden="true" className="size-6 text-muted-foreground animate-spin" />
      <div ref={headingRef} id="pesanan-dibuat" tabIndex={-1} className="rounded-button outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
        <TwoToneHeading as="h2" level="h3" first={copy.placedTitle} second={copy.placedSecond} />
      </div>
      <div role="status" className="grid gap-2 text-body-lg text-pretty text-muted-foreground">
        <p>
          {copy.placedCode(code)} {copy.placedDescription}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="lg" arrow>
          <a href={paymentUrl}>{copy.openPayment}</a>
        </Button>
        <ArrowLink href={statusUrl} variant="secondary" size="lg">
          {copy.viewStatus}
        </ArrowLink>
      </div>
    </section>
  );
}
