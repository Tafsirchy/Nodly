import {
  HairlineListSkeleton,
  MetricStripSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function ClientDetailLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading client details">
      <Skeleton className="h-3.5 w-28" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48 rounded-lg" />
            <Skeleton className="h-3.5 w-64" />
          </div>
        </div>
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>
      <MetricStripSkeleton columns={3} />
      <HairlineListSkeleton rows={4} showHeader />
    </div>
  );
}
