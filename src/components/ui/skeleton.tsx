import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Calm Ink Skeleton — low-contrast neutral shimmer matching exact layout geometry (CLS = 0).
 * Automatically falls back to static surface under `prefers-reduced-motion: reduce`.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "nodly-shimmer rounded-md bg-[#F4F4F5]",
        className
      )}
      {...props}
    />
  );
}

export function PageHeaderSkeleton({
  hasActions = true,
}: {
  hasActions?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52 rounded-lg" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {hasActions && (
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      )}
    </div>
  );
}

export function MetricStripSkeleton({
  columns = 4,
}: {
  columns?: 3 | 4;
}) {
  return (
    <section
      className={cn(
        "grid divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#E4E4E7] bg-white sm:grid-cols-2 sm:divide-y-0 lg:divide-x",
        columns === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"
      )}
    >
      {Array.from({ length: columns }).map((_, idx) => (
        <div key={idx} className="space-y-2.5 p-5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-20 rounded-lg" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
    </section>
  );
}

export function HairlineListSkeleton({
  rows = 5,
  showHeader = true,
}: {
  rows?: number;
  showHeader?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
      {showHeader && (
        <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-5 py-3">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3.5 w-16" />
        </div>
      )}
      <div className="divide-y divide-[#F4F4F5]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-4 w-56 max-w-[65%]" />
              </div>
              <Skeleton className="h-3 w-44 max-w-[50%]" />
            </div>
            <Skeleton className="h-7 w-20 rounded-lg" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function ProjectWorkspaceSkeleton() {
  return (
    <div className="space-y-5">
      {/* Slim breadcrumb + title + action row */}
      <div className="space-y-3">
        <Skeleton className="h-3.5 w-28" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-64 rounded-lg" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-72" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Underline tab bar */}
      <div className="flex gap-6 border-b border-[#E4E4E7] pb-2.5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>

      {/* Gallery Canvas Split (Left visual preview + Right pins/approvals) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-36 rounded-lg" />
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
          <Skeleton className="aspect-[16/10] w-full rounded-xl border border-[#E4E4E7]" />
        </div>
        <div className="space-y-3 lg:col-span-4">
          <HairlineListSkeleton rows={4} showHeader />
        </div>
      </div>
    </div>
  );
}
