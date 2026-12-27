"use client";

import * as React from "react";
import Link from "next/link";
import type { MemberRole } from "@prisma/client";
import { ChevronRight, Menu } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface TopbarProps {
  title?: string;
  breadcrumbs?: BreadcrumbItem[];
  role?: MemberRole;
  actions?: React.ReactNode;
  onMenuClick?: () => void;
  className?: string;
}

export function Topbar({
  title,
  breadcrumbs,
  role,
  actions,
  onMenuClick,
  className,
}: TopbarProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-4 border-b border-[#E4E4E7] bg-white/90 px-4 backdrop-blur-sm sm:px-6",
        className
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B] lg:hidden cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}

        <div className="min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm min-w-0">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    {idx > 0 && (
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]"
                        aria-hidden="true"
                      />
                    )}
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="truncate text-[#52525B] transition-colors hover:text-[#09090B]"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className={cn(
                          "truncate",
                          isLast ? "font-semibold text-[#09090B]" : "text-[#52525B]"
                        )}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          ) : (
            title && (
              <h1 className="truncate text-sm font-semibold tracking-[-0.015em] text-[#09090B]">
                {title}
              </h1>
            )
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {actions}
        {role && (
          <StatusBadge
            status={role}
            className="hidden sm:inline-flex"
          />
        )}
      </div>
    </header>
  );
}
