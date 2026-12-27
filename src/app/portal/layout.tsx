import { PortalShell } from "@/components/layout/portal-shell";
import { requirePageAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requirePageAuth("client");

  return (
    <PortalShell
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
    >
      {children}
    </PortalShell>
  );
}
