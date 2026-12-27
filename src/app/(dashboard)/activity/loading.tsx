import {
  HairlineListSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function ActivityLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading activity log">
      <PageHeaderSkeleton hasActions={false} />
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
      <HairlineListSkeleton rows={8} showHeader />
    </div>
  );
}
