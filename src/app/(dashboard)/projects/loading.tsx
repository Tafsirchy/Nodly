import {
  HairlineListSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function ProjectsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading projects">
      <PageHeaderSkeleton hasActions />
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-9 w-64 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>
      <HairlineListSkeleton rows={5} showHeader />
    </div>
  );
}
