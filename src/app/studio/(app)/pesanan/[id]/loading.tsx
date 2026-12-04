import { CardSkeleton, LoadingRegion, RowSkeleton, SkeletonText } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Kerangka detail pesanan, sama dengan halamannya: status + aksi (kanan di desktop, paling atas di HP),
 * lalu karya, pembeli, pembayaran, dan linimasa.
 */
export default function Loading() {
  return (
    <>
      <Skeleton className="mb-2 h-8 w-36 rounded-button" />
      <div className="mb-6 grid gap-1.5">
        <SkeletonText className="w-56 text-h3" />
        <SkeletonText className="w-64 text-sm" />
      </div>
      <LoadingRegion label="pesanan" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <CardSkeleton titleClassName="w-40" contentClassName="grid gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <SkeletonText key={i} className="w-full text-sm" />
            ))}
            <Skeleton className="mt-2 h-9 rounded-button" />
            <Skeleton className="h-9 rounded-button" />
          </CardSkeleton>
        </div>
        <div className="grid min-w-0 gap-5 lg:col-start-1 lg:row-start-1">
          <CardSkeleton titleClassName="w-24" contentClassName="grid gap-3">
            <RowSkeleton className="h-18" />
            <SkeletonText className="w-full text-sm" />
            <SkeletonText className="w-full text-sm" />
          </CardSkeleton>
          <CardSkeleton titleClassName="w-24" contentClassName="grid gap-2">
            {["w-40", "w-56", "w-36", "w-full", "w-2/3"].map((width) => (
              <SkeletonText key={width} className={`${width} text-sm`} />
            ))}
            <Skeleton className="mt-1 h-8 w-32 rounded-button" />
          </CardSkeleton>
          <CardSkeleton titleClassName="w-28" contentClassName="grid gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <SkeletonText key={i} className="w-3/4 text-sm" />
            ))}
          </CardSkeleton>
          <CardSkeleton titleClassName="w-24" contentClassName="grid gap-3">
            {Array.from({ length: 3 }, (_, i) => (
              <RowSkeleton key={i} className="h-12" />
            ))}
          </CardSkeleton>
        </div>
      </LoadingRegion>
    </>
  );
}
