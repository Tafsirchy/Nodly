import { AgencyShell } from "@/components/layout/agency-shell";
import { requirePageAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requirePageAuth("agency");

  return (
    <AgencyShell
      workspace={{
        id: ctx.workspace.id,
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        logoUrl: ctx.workspace.logoUrl,
        brandColor: ctx.workspace.brandColor,
      }}
      user={{
        id: ctx.user.id,
        name: ctx.user.name,
        email: ctx.user.email,
        avatarUrl: ctx.user.avatarUrl,
      }}
      role={ctx.role}
      isSuperAdmin={ctx.isSuperAdmin}
    >
      {children}
    </AgencyShell>
  );
}
