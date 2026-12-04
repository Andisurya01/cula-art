import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orderListHref, type OrderListFilters } from "../filters";

/** Tautan halaman sebelumnya/berikutnya; filter ikut di URL. Satu halaman saja: tidak tampil. */
export function OrderPagination({
  filters,
  page,
  pageCount,
}: {
  filters: OrderListFilters;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;

  const previous = (
    <>
      <ChevronLeft />
      Sebelumnya
    </>
  );
  const next = (
    <>
      Berikutnya
      <ChevronRight />
    </>
  );

  return (
    <nav aria-label="Halaman daftar pesanan" className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Button asChild variant="outline" size="sm">
          <Link href={orderListHref(filters, page - 1)} rel="prev">
            {previous}
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          {previous}
        </Button>
      )}
      <span className="text-xs text-muted-foreground">
        Halaman {page} dari {pageCount}
      </span>
      {page < pageCount ? (
        <Button asChild variant="outline" size="sm">
          <Link href={orderListHref(filters, page + 1)} rel="next">
            {next}
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          {next}
        </Button>
      )}
    </nav>
  );
}
