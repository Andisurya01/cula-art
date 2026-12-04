import { LoadingRegion, PageHeaderSkeleton, SkeletonText } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

const ROWS = 6;

/**
 * Kerangka daftar Pesanan: filter status, form cari + tanggal, lalu kartu pesanan (sama dengan
 * `OrderList`). Detail pesanan punya kerangka sendiri (`[id]/loading.tsx`).
 */
export default function Loading() {
  return (
    <>
      <PageHeaderSkeleton title="Pesanan" />
      <LoadingRegion label="pesanan" className="grid gap-4">
        <div className="flex gap-2 overflow-hidden">
          {["w-16", "w-28", "w-32", "w-20", "w-18", "w-36"].map((width) => (
            <Skeleton key={width} className={`h-9 shrink-0 rounded-button ${width}`} />
          ))}
        </div>

        <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
          <div className="col-span-2 grid gap-1 sm:w-64">
            <SkeletonText className="w-36 text-xs" />
            <Skeleton className="h-10" />
          </div>
          {["dari", "sampai"].map((key) => (
            <div key={key} className="grid gap-1">
              <SkeletonText className="w-16 text-xs" />
              <Skeleton className="h-10 sm:w-38" />
            </div>
          ))}
          <Skeleton className="col-span-2 h-9 w-20 rounded-button" />
        </div>

        <SkeletonText className="w-20 text-sm" />
        <div className="grid gap-2.5">
          {Array.from({ length: ROWS }, (_, i) => (
            <div
              key={i}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-card-nested bg-card p-4 ring-1 ring-border/70 lg:grid-cols-[10.5rem_minmax(0,1fr)_auto_auto] lg:gap-x-4"
            >
              <div>
                <SkeletonText className="w-36 text-sm" />
                <SkeletonText className="mt-0.5 w-28 text-xs" />
              </div>
              <Skeleton className="h-5 w-20 justify-self-end rounded-badge lg:order-4" />
              <div className="lg:order-2">
                <SkeletonText className="w-32 text-sm" />
                <SkeletonText className="w-12 text-xs" />
              </div>
              <SkeletonText className="w-24 justify-self-end text-sm lg:order-3" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </>
  );
}
