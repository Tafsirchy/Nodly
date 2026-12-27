import { renderNodlyEmail } from "@/lib/email-templates";
import { isDemoMode } from "@/lib/env";
import { requirePageAuth } from "@/lib/rbac";
import { getWorkspaceSettings, listWorkspaceMembers } from "@/modules/workspace";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await requirePageAuth("agency");
  const [settings, members] = await Promise.all([
    getWorkspaceSettings(ctx),
    listWorkspaceMembers(ctx),
  ]);

  const sampleEmailHtml = renderNodlyEmail({
    workspaceName: settings.name,
    brandColor: settings.brandColor,
    preheader: "Homepage Concept V2 is ready for your Nod.",
    statusBadge: { label: "Version 2 · In Review", tone: "review" },
    heading: "Homepage Concept — Monsoon Edit is ready",
    intro:
      "Your studio uploaded V2 with updated hero contrast and typography. Click directly on the artwork to drop pin-point visual feedback or approve and lock it.",
    metaRows: [
      { label: "Project", value: "Aranya Brand & Flagship Storefront" },
      { label: "Deliverable", value: "Homepage Concept (V2)", mono: true },
      { label: "Revisions Used", value: "1 / 3", mono: true },
    ],
    cta: {
      label: "Review in Client Portal",
      url: "https://portal.nodly.app/portal",
      style: "accent",
    },
    secondaryNote: "No password required — your studio portal link works seamlessly on desktop and mobile.",
  });

  return (
    <SettingsClient
      workspace={{
        id: settings.id,
        name: settings.name,
        slug: settings.slug,
        customDomain: settings.customDomain,
        logoUrl: settings.logoUrl,
        logoSignedUrl: settings.logoSignedUrl,
        brandColor: settings.brandColor,
        plan: settings.plan,
        paymentSettings: settings.paymentSettings,
        notificationSettings: settings.notificationSettings,
        planLimits: settings.planLimits,
      }}
      members={members}
      currentUserId={ctx.user.id}
      canEdit={ctx.role === "OWNER" || ctx.role === "ADMIN"}
      demoMode={isDemoMode()}
      sampleEmailHtml={sampleEmailHtml}
    />
  );
}
