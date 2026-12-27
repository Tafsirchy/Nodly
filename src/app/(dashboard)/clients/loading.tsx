import {
  HairlineListSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function ClientsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading clients">
      <PageHeaderSkeleton hasActions />
      <Skeleton className="h-9 w-72 rounded-lg" />
      <HairlineListSkeleton rows={5} showHeader />
    </div>
  );
}
