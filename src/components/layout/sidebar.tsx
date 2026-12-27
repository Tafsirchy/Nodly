"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { MemberRole } from "@prisma/client";
import {
  Activity,
  CreditCard,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { NotificationBell } from "@/components/layout/notification-bell";
import { authClient } from "@/lib/auth-client";
import { cn, getInitials } from "@/lib/utils";

export interface ShellWorkspaceInfo {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  brandColor: string;
  plan?: string;
}

export interface ShellUserInfo {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

export interface SidebarProps {
  workspace: ShellWorkspaceInfo;
  user: ShellUserInfo;
  role: MemberRole;
  isSuperAdmin?: boolean;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, matchExact: true },
  { label: "Clients", href: "/clients", icon: Users },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "Invoices", href: "/invoices", icon: CreditCard, adminOnly: true },
  { label: "Activity Log", href: "/activity", icon: Activity },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar({
  workspace,
  user,
  role,
  isSuperAdmin = false,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      window.location.assign("/login");
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Workspace Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-[#E4E4E7] px-4">
        <Link
          href="/dashboard"
          onClick={onMobileClose}
          className="flex items-center gap-2.5 min-w-0 group"
        >
          {workspace.logoUrl ? (
            <img
              src={workspace.logoUrl}
              alt={workspace.name}
              className="h-8 w-8 rounded-lg border border-[#E4E4E7] object-cover shrink-0"
            />
          ) : (
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold tracking-tight text-white shadow-[0_1px_2px_rgba(9,9,11,0.1)]"
              style={{ backgroundColor: "var(--brand-accent)" }}
            >
              {getInitials(workspace.name || "ND")}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-[-0.015em] text-[#09090B] group-hover:text-[#18181B]">
              {workspace.name}
            </p>
            <p className="truncate text-[11px] text-[#71717A]">
              {workspace.plan ? `${workspace.plan} Workspace` : "Agency Workspace"}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden lg:block">
            <NotificationBell align="left" />
          </div>
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] lg:hidden cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#A1A1AA]">
          Workspace
        </p>
        <ul className="space-y-0.5">
          {NAV_ITEMS.filter(
            (item) => !item.adminOnly || role === "OWNER" || role === "ADMIN"
          ).map((item) => {
            const activeTarget = pendingHref ?? pathname;
            const isActive = item.matchExact
              ? activeTarget === item.href
              : activeTarget === item.href || activeTarget.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={true}
                  onMouseEnter={() => router.prefetch(item.href)}
                  onFocus={() => router.prefetch(item.href)}
                  onClick={() => {
                    if (pathname !== item.href) setPendingHref(item.href);
                    onMobileClose?.();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150",
                    isActive
                      ? "bg-[#F4F4F5] text-[#09090B]"
                      : "text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                  )}
                >
                  {isActive && (
                    <span
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full"
                      style={{ backgroundColor: "var(--brand-accent)" }}
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive
                        ? "text-[var(--brand-accent)]"
                        : "text-[#71717A] group-hover:text-[#18181B]"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {isSuperAdmin && (
          <div className="mt-6 border-t border-[#E4E4E7] pt-4">
            <p className="mb-2 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#A1A1AA]">
              Platform Owner
            </p>
            <Link
              href="/admin"
              prefetch={true}
              onMouseEnter={() => router.prefetch("/admin")}
              onClick={onMobileClose}
              className="flex items-center gap-2.5 rounded-lg bg-[#18181B] px-2.5 py-2 text-xs font-medium text-white transition hover:bg-[#27272A]"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Super Admin Panel</span>
            </Link>
          </div>
        )}
      </nav>

      {/* User Profile + Sign Out Footer */}
      <div className="border-t border-[#E4E4E7] p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <Avatar name={user.name} src={user.avatarUrl} size="sm" tone="neutral" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-[#09090B]">{user.name}</p>
              <StatusBadge status={role} className="px-1.5 py-0 text-[10px]" />
            </div>
            <p className="truncate text-[11px] text-[#71717A]">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#09090B] disabled:opacity-50 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 text-[#71717A]" aria-hidden="true" />
          <span>{signingOut ? "Signing out..." : "Sign out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[#E4E4E7] bg-white">
        <div className="sticky top-0 h-screen max-h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#09090B]/40 backdrop-blur-[2px]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#E4E4E7] bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
