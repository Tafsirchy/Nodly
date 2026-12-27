import {
  HairlineListSkeleton,
  PageHeaderSkeleton,
  Skeleton,
} from "@/components/ui/skeleton";

export default function PortalHomeLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading client portal">
      <PageHeaderSkeleton hasActions={false} />
      <HairlineListSkeleton rows={3} showHeader />
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-5 w-52" />
            <Skeleton className="h-3.5 w-full" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3.5 w-5/6" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
