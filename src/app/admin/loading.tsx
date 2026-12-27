import {
  HairlineListSkeleton,
  MetricStripSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading platform control center">
      <PageHeaderSkeleton hasActions={false} />
      <MetricStripSkeleton columns={4} />
      <div className="flex gap-6 border-b border-[#E4E4E7] pb-2.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-32" />
      </div>
      <HairlineListSkeleton rows={5} showHeader />
    </div>
  );
}
