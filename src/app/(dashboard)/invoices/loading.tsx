import {
  HairlineListSkeleton,
  MetricStripSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function InvoicesLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading billing hub">
      <PageHeaderSkeleton hasActions={false} />
      <MetricStripSkeleton columns={4} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
        <Skeleton className="h-9 w-56 rounded-lg" />
      </div>
      <HairlineListSkeleton rows={6} showHeader />
    </div>
  );
}
