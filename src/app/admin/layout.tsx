import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { DemoBanner } from "@/components/layout/demo-banner";
import { NotificationBell } from "@/components/layout/notification-bell";
import { requirePageAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requirePageAuth("super_admin");

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <DemoBanner currentEmail={ctx.user.email} currentRole={ctx.role} />

      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="flex items-center gap-2.5">
              <img
                src="/assets/favicon-web.png"
                alt="Nodly"
                className="h-7 w-7 rounded-lg"
              />
              <span className="text-sm font-semibold tracking-tight text-[#09090B]">
                Nodly Control Center
              </span>
            </Link>
            <span className="rounded-full border border-[#18181B] bg-[#18181B] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
              SUPER ADMIN
            </span>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell align="right" />
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
            >
              Agency Workspace
              <ArrowUpRight className="h-3.5 w-3.5 text-[#52525B]" />
            </Link>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[#09090B]">{ctx.user.name}</p>
              <p className="font-mono text-[11px] text-[#52525B]">{ctx.user.email}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
