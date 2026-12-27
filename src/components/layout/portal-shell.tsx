"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { MemberRole } from "@prisma/client";
import { FolderKanban, LogOut } from "lucide-react";
import { DemoBanner } from "@/components/layout/demo-banner";
import { NotificationBell } from "@/components/layout/notification-bell";
import type { ShellUserInfo, ShellWorkspaceInfo } from "@/components/layout/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { deriveBrandPalette } from "@/lib/security";
import { cn, getInitials } from "@/lib/utils";

export interface PortalShellProps {
  workspace: ShellWorkspaceInfo;
  user: ShellUserInfo;
  role?: MemberRole;
  children: React.ReactNode;
  className?: string;
}

export function PortalShell({
  workspace,
  user,
  role = "CLIENT",
  children,
  className,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  const palette = React.useMemo(
    () => deriveBrandPalette(workspace.brandColor),
    [workspace.brandColor]
  );

  const brandVars = {
    "--brand-accent": palette.accent,
    "--brand-accent-hover": palette.accentHover,
    "--brand-accent-soft": palette.accentSoft,
  } as React.CSSProperties;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <div style={brandVars} className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#09090B]">
      <DemoBanner currentEmail={user.email} currentRole={role} />

      {/* Minimalist Gallery-Clean White-Label Portal Header */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/portal" className="flex items-center gap-2.5 min-w-0 group">
              {workspace.logoUrl ? (
                <img
                  src={workspace.logoUrl}
                  alt={workspace.name}
                  className="h-8 w-8 rounded-lg border border-[#E4E4E7] object-cover shrink-0"
                />
              ) : (
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: "var(--brand-accent)" }}
                >
                  {getInitials(workspace.name || "ND")}
                </div>
              )}
              <span className="truncate text-sm font-semibold tracking-[-0.015em] text-[#09090B]">
                {workspace.name}
              </span>
            </Link>

            <Badge variant="accent" className="hidden sm:inline-flex">
              Client Portal
            </Badge>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell align="right" />
            <Link
              href="/portal"
              prefetch={true}
              onMouseEnter={() => router.prefetch("/portal")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                pathname === "/portal"
                  ? "bg-[#F4F4F5] text-[#09090B]"
                  : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
              )}
            >
              <FolderKanban className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
              <span>My Projects</span>
            </Link>

            <div className="h-5 w-px bg-[#E4E4E7] hidden sm:block" aria-hidden="true" />

            <div className="hidden md:flex items-center gap-2">
              <Avatar name={user.name} src={user.avatarUrl} size="sm" tone="neutral" />
              <div className="text-left leading-tight">
                <p className="text-xs font-medium text-[#09090B]">{user.name}</p>
                <p className="text-[11px] text-[#71717A]">{user.email}</p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={signingOut}
              onClick={handleSignOut}
              className="gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5 text-[#71717A]" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className={cn("flex-1 px-4 py-8 sm:px-6", className)}>
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>

      <footer className="border-t border-[#E4E4E7] bg-white py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[#71717A] sm:px-6">
          <span>{workspace.name} · Dedicated Client Portal</span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[#09090B]"
          >
            <span>Powered by</span>
            <img src="/assets/favicon-web.png" alt="" className="h-4 w-4 rounded-sm" />
            <span className="font-semibold text-[#09090B]">Nodly</span>
            <span className="text-[#A1A1AA]">· Launch your own →</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
