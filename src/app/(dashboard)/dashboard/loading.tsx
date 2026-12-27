import {
  HairlineListSkeleton,
  MetricStripSkeleton,
  PageHeaderSkeleton,
} from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading dashboard">
      <PageHeaderSkeleton hasActions />
      <MetricStripSkeleton columns={4} />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <HairlineListSkeleton rows={4} showHeader />
        </div>
        <div className="lg:col-span-5">
          <HairlineListSkeleton rows={4} showHeader />
        </div>
      </div>
    </div>
  );
}
