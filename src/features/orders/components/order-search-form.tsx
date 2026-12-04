"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { ORDER_SEARCH_MAX, orderListHref, orderListHrefFromForm, type OrderListFilters } from "../filters";

/**
 * Cari kode/nama pembeli + rentang tanggal (WIB) sebagai form GET biasa (jalan tanpa JS). Dengan JS,
 * URL dirapikan lewat parser yang sama dengan server. Halaman memberi `key` dari filter, jadi isian
 * ikut berubah saat filter diganti dari luar (Reset, tombol Kembali).
 */
export function OrderSearchForm({ filters }: { filters: OrderListFilters }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const searchActive = filters.q !== "" || filters.from !== null || filters.to !== null;

  return (
    <form
      action={routes.studio.orders}
      method="get"
      role="search"
      aria-label="Cari pesanan"
      onSubmit={(event) => {
        event.preventDefault();
        const href = orderListHrefFromForm(new FormData(event.currentTarget).entries());
        startTransition(() => router.push(href, { scroll: false }));
      }}
      className={cn("grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap", pending && "opacity-70")}
    >
      {filters.status !== "semua" && <input type="hidden" name="status" value={filters.status} />}
      <div className="col-span-2 grid min-w-0 gap-1 sm:w-64">
        <Label htmlFor="order-search-q" className="text-xs text-muted-foreground">
          Kode atau nama pembeli
        </Label>
        <Input
          id="order-search-q"
          type="search"
          name="q"
          defaultValue={filters.q}
          maxLength={ORDER_SEARCH_MAX}
          placeholder="mis. GSK-261202 atau Budi"
          enterKeyHint="search"
          autoComplete="off"
        />
      </div>
      <div className="grid min-w-0 gap-1">
        <Label htmlFor="order-search-from" className="text-xs text-muted-foreground">
          Dari (WIB)
        </Label>
        <Input id="order-search-from" type="date" name="dari" defaultValue={filters.from ?? ""} className="sm:w-38" />
      </div>
      <div className="grid min-w-0 gap-1">
        <Label htmlFor="order-search-to" className="text-xs text-muted-foreground">
          Sampai (WIB)
        </Label>
        <Input
          id="order-search-to"
          type="date"
          name="sampai"
          defaultValue={filters.to ?? ""}
          min={filters.from ?? undefined}
          className="sm:w-38"
        />
      </div>
      <div className="col-span-2 flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          <Search />
          Cari
        </Button>
        {searchActive && (
          <Button asChild variant="ghost">
            <Link href={orderListHref({ status: filters.status })} scroll={false}>
              <X />
              Hapus pencarian
            </Link>
          </Button>
        )}
      </div>
    </form>
  );
}
