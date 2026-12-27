import * as React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D8] bg-white px-6 py-12 text-center",
        className
      )}
    >
      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold tracking-[-0.01em] text-[#09090B]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#52525B] leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
