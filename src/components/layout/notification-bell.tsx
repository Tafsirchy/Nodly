"use client";

import * as React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatRelativeTime } from "@/lib/utils";

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface SharedNotificationState {
  items: NotificationRow[];
  unreadCount: number;
  page: number;
  hasMore: boolean;
  total: number;
  loaded: boolean;
}

// Module-level deduplication & shared cache so desktop + mobile bells share ONE fetch
let sharedState: SharedNotificationState = {
  items: [],
  unreadCount: 0,
  page: 1,
  hasMore: false,
  total: 0,
  loaded: false,
};
let inflightFetch: Promise<SharedNotificationState> | null = null;
let lastFetchedAt = 0;
const listeners = new Set<(state: SharedNotificationState) => void>();

function notifyListeners(next: SharedNotificationState) {
  sharedState = next;
  listeners.forEach((fn) => fn(next));
}

async function fetchSharedNotifications(force = false): Promise<SharedNotificationState> {
  const now = Date.now();
  if (!force && sharedState.loaded && now - lastFetchedAt < 15_000) {
    return sharedState;
  }
  if (inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    try {
      const res = await fetch("/api/v1/notifications?limit=15&page=1", { cache: "no-store" });
      if (!res.ok) return sharedState;
      const json = (await res.json()) as {
        data?: {
          items: NotificationRow[];
          unreadCount: number;
          page?: number;
          hasMore?: boolean;
          total?: number;
        };
      };
      if (json.data) {
        lastFetchedAt = Date.now();
        notifyListeners({
          items: json.data.items,
          unreadCount: json.data.unreadCount,
          page: json.data.page ?? 1,
          hasMore: Boolean(json.data.hasMore),
          total: json.data.total ?? json.data.items.length,
          loaded: true,
        });
      }
      return sharedState;
    } catch {
      return sharedState;
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}

export function NotificationBell({
  align = "right",
  className,
}: {
  align?: "left" | "right";
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [state, setState] = React.useState<SharedNotificationState>(sharedState);
  const [loading, setLoading] = React.useState(!sharedState.loaded);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const listener = (next: SharedNotificationState) => setState(next);
    listeners.add(listener);

    let active = true;
    void fetchSharedNotifications(false).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, []);

  React.useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      if (!state.loaded) setLoading(true);
      await fetchSharedNotifications(true);
      setLoading(false);
    }
  }

  async function handleMarkAllRead() {
    notifyListeners({
      ...sharedState,
      items: sharedState.items.map((i) => ({ ...i, isRead: true })),
      unreadCount: 0,
    });
    await fetch("/api/v1/notifications/read", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  }

  async function handleItemClick(item: NotificationRow) {
    if (!item.isRead) {
      notifyListeners({
        ...sharedState,
        items: sharedState.items.map((i) =>
          i.id === item.id ? { ...i, isRead: true } : i
        ),
        unreadCount: Math.max(0, sharedState.unreadCount - 1),
      });
      void fetch("/api/v1/notifications/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
    }
    setOpen(false);
    if (item.linkUrl) {
      router.push(item.linkUrl);
    }
  }

  async function handleLoadMore() {
    if (loadingMore || !state.hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = state.page + 1;
      const res = await fetch(`/api/v1/notifications?limit=15&page=${nextPage}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: {
          items: NotificationRow[];
          unreadCount: number;
          page: number;
          hasMore: boolean;
          total: number;
        };
      };
      if (json.data) {
        const existingIds = new Set(sharedState.items.map((i) => i.id));
        const merged = [
          ...sharedState.items,
          ...json.data.items.filter((i) => !existingIds.has(i.id)),
        ];
        notifyListeners({
          items: merged,
          unreadCount: json.data.unreadCount,
          page: json.data.page,
          hasMore: json.data.hasMore,
          total: json.data.total,
          loaded: true,
        });
      }
    } finally {
      setLoadingMore(false);
    }
  }

  const { items, unreadCount, hasMore } = state;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold text-white tabular-nums"
            style={{ backgroundColor: "var(--brand-accent)" }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "absolute z-50 mt-2 w-80 sm:w-96 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-[0_12px_32px_rgba(9,9,11,0.1)]",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5">
            <span className="text-xs font-semibold text-[#09090B]">
              Notifications{" "}
              {unreadCount > 0 && (
                <span className="ml-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                  ({unreadCount})
                </span>
              )}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B] transition hover:text-[#09090B] cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#F4F4F5]">
            {loading && items.length === 0 ? (
              <div className="divide-y divide-[#F4F4F5]" aria-busy="true">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-start gap-2.5 px-4 py-3.5">
                    <Skeleton className="mt-1 h-2 w-2 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-2.5 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-[#71717A]">
                You&apos;re all caught up — zero notifications right now.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={cn(
                    "flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[#FAFAFA] cursor-pointer",
                    !item.isRead && "bg-[var(--brand-accent-soft)]/45"
                  )}
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: item.isRead ? "transparent" : "var(--brand-accent)",
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#09090B]">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#52525B]">
                      {item.body}
                    </p>
                    <p className="mt-1 text-[10px] text-[#A1A1AA]">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </button>
              ))
            )}
            {hasMore && (
              <div className="bg-[#FAFAFA] px-4 py-2.5 text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="text-xs font-medium text-[#09090B] transition hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {loadingMore ? "Loading older updates..." : "Load older notifications"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
