"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Generates compact page number sequence with ellipsis (Linear/Stripe style):
 * e.g. [1, 2, 3, "ellipsis", 10]
 */
function getPageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);

  return pages;
}

/**
 * Client-side pagination hook that automatically resets to page 1 when filters/search change
 * and clamps safely if items shrink (e.g. after deleting or updating a row).
 */
export function usePagination<T>(
  items: T[],
  pageSize: number,
  resetKey?: string | number
) {
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  React.useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  const pageItems = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  return {
    page: safePage,
    setPage,
    pageSize,
    totalItems,
    totalPages,
    pageItems,
  };
}

export interface PaginationProps {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  /** Keep summary bar visible even on 1-page directories (default: true for directories) */
  alwaysShow?: boolean;
  itemLabel?: string;
  className?: string;
}

/**
 * Calm Ink Pagination Bar — hairline-framed, tabular-nums, keyboard-accessible.
 */
export function Pagination({
  page,
  totalItems,
  pageSize,
  onPageChange,
  alwaysShow = true,
  itemLabel = "items",
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0) return null;
  if (!alwaysShow && totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);
  const pages = getPageNumbers(safePage, totalPages);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4 text-xs text-[#52525B]",
        className
      )}
    >
      <p className="tabular-nums text-[#71717A]">
        Showing <span className="font-medium text-[#09090B]">{startIdx}–{endIdx}</span> of{" "}
        <span className="font-medium text-[#09090B]">{totalItems}</span> {itemLabel}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5] disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {totalPages > 1 && (
          <div className="hidden items-center gap-1 sm:flex">
            {pages.map((p, idx) =>
              p === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-[#A1A1AA] select-none"
                  aria-hidden="true"
                >
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPageChange(p)}
                  aria-current={p === safePage ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-medium tabular-nums transition cursor-pointer",
                    p === safePage
                      ? "bg-[#18181B] text-white"
                      : "border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                  )}
                >
                  {p}
                </button>
              )
            )}
          </div>
        )}

        <span className="px-2 font-mono text-[11px] text-[#71717A] tabular-nums sm:hidden">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5] disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

/**
 * Server-driven URL Pagination Bar using Next.js `<Link>` for SSR pages like `/activity`.
 */
export function ServerPagination({
  page,
  totalItems,
  pageSize,
  basePath,
  extraParams,
  itemLabel = "items",
  className,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
  itemLabel?: string;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);
  const pages = getPageNumbers(safePage, totalPages);

  function buildHref(targetPage: number) {
    const sp = new URLSearchParams();
    if (extraParams) {
      for (const [k, v] of Object.entries(extraParams)) {
        if (v) sp.set(k, v);
      }
    }
    if (targetPage > 1) sp.set("page", String(targetPage));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4 text-xs text-[#52525B]",
        className
      )}
    >
      <p className="tabular-nums text-[#71717A]">
        Showing <span className="font-medium text-[#09090B]">{startIdx}–{endIdx}</span> of{" "}
        <span className="font-medium text-[#09090B]">{totalItems}</span> {itemLabel}
      </p>

      <div className="flex items-center gap-1">
        {safePage > 1 ? (
          <Link
            href={buildHref(safePage - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Prev</span>
          </Link>
        ) : (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] opacity-40">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Prev</span>
          </span>
        )}

        {totalPages > 1 && (
          <div className="hidden items-center gap-1 sm:flex">
            {pages.map((p, idx) =>
              p === "ellipsis" ? (
                <span key={`ellipsis-${idx}`} className="px-1.5 text-[#A1A1AA]">
                  …
                </span>
              ) : (
                <Link
                  key={p}
                  href={buildHref(p)}
                  aria-current={p === safePage ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-medium tabular-nums transition",
                    p === safePage
                      ? "bg-[#18181B] text-white"
                      : "border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                  )}
                >
                  {p}
                </Link>
              )
            )}
          </div>
        )}

        <span className="px-2 font-mono text-[11px] text-[#71717A] tabular-nums sm:hidden">
          {safePage} / {totalPages}
        </span>

        {safePage < totalPages ? (
          <Link
            href={buildHref(safePage + 1)}
            aria-label="Next page"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#09090B] opacity-40">
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
