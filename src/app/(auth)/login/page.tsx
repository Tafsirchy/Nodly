import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { DEMO_PERSONAS } from "@/lib/demo";
import { isDemoMode } from "@/lib/env";
import { getAuthContext } from "@/lib/rbac";
import { deriveBrandPalette, sanitizeBrandColor } from "@/lib/security";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; workspace?: string; email?: string }>;
}) {
  const ctx = await getAuthContext().catch(() => null);
  if (ctx) {
    redirect(
      ctx.isSuperAdmin ? "/admin" : ctx.role === "CLIENT" ? "/portal" : "/dashboard"
    );
  }

  const sp = await searchParams;
  const demoMode = isDemoMode();

  let brandedWorkspace: {
    name: string;
    slug: string;
    logoUrl: string | null;
    brandColor: string;
    palette: { accent: string; accentHover: string; accentSoft: string };
  } | null = null;

  if (sp.workspace) {
    const ws = await db.workspace
      .findUnique({
        where: { slug: sp.workspace.trim().toLowerCase() },
        select: { name: true, slug: true, logoUrl: true, brandColor: true },
      })
      .catch(() => null);
    if (ws) {
      const safe = sanitizeBrandColor(ws.brandColor);
      brandedWorkspace = {
        ...ws,
        brandColor: safe,
        palette: deriveBrandPalette(safe),
      };
    }
  }

  return (
    <LoginClient
      demoMode={demoMode}
      demoPersonas={demoMode ? DEMO_PERSONAS : []}
      nextUrl={sp.next}
      initialEmail={sp.email}
      brandedWorkspace={brandedWorkspace}
    />
  );
}
