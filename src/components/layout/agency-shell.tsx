"use client";

import * as React from "react";
import type { MemberRole } from "@prisma/client";
import { Menu } from "lucide-react";
import { DemoBanner } from "@/components/layout/demo-banner";
import { NotificationBell } from "@/components/layout/notification-bell";
import {
  Sidebar,
  type ShellUserInfo,
  type ShellWorkspaceInfo,
} from "@/components/layout/sidebar";
import { deriveBrandPalette } from "@/lib/security";
import { cn } from "@/lib/utils";

export interface AgencyShellProps {
  workspace: ShellWorkspaceInfo;
  user: ShellUserInfo;
  role: MemberRole;
  isSuperAdmin?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function AgencyShell({
  workspace,
  user,
  role,
  isSuperAdmin = false,
  children,
  className,
}: AgencyShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const palette = React.useMemo(
    () => deriveBrandPalette(workspace.brandColor),
    [workspace.brandColor]
  );

  const brandVars = {
    "--brand-accent": palette.accent,
    "--brand-accent-hover": palette.accentHover,
    "--brand-accent-soft": palette.accentSoft,
  } as React.CSSProperties;

  return (
    <div style={brandVars} className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#09090B]">
      <DemoBanner currentEmail={user.email} currentRole={role} />
      <div className="flex flex-1 min-w-0">
        <Sidebar
          workspace={workspace}
          user={user}
          role={role}
          isSuperAdmin={isSuperAdmin}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />
        <div className="flex flex-1 flex-col min-w-0">
          {/* Mobile-only compact header — zero wasted chrome on desktop */}
          <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-[#E4E4E7] bg-white/95 px-4 backdrop-blur-sm lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-sm font-semibold text-[#09090B]">
              {workspace.name}
            </span>
            <NotificationBell align="right" />
          </header>

          <main className={cn("flex-1 px-5 py-6 sm:px-8 lg:px-10 lg:py-8", className)}>
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
