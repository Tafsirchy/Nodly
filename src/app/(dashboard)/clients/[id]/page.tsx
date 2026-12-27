import { ArrowLeft, Building2, FolderKanban, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { requirePageAuth } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";
import { getClientById } from "@/modules/clients";
import { ClientPortalLinkCard } from "./client-portal-link-card";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePageAuth("agency");
  const { id } = await params;

  let client;
  try {
    client = await getClientById(ctx, id);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Link
        href="/clients"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] hover:text-[#09090B]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Clients
      </Link>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <Avatar name={client.name} size="lg" />
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[#09090B]">
                {client.name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#52525B]">
                {client.companyName && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-[#A1A1AA]" />
                    {client.companyName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-mono">
                  <Mail className="h-3.5 w-3.5 text-[#A1A1AA]" />
                  {client.email}
                </span>
                {client.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#A1A1AA]" />
                    {client.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <ClientPortalLinkCard
            clientId={client.id}
            clientEmail={client.email}
            workspaceSlug={ctx.workspace.slug}
          />
        </CardContent>
      </Card>

      <section className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
        <div className="border-b border-[#E4E4E7] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#09090B]">
            Assigned Projects ({client.projects.length})
          </h2>
        </div>
        {client.projects.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-[#71717A]">
            No projects assigned to this client yet.
          </p>
        ) : (
          <div className="divide-y divide-[#F4F4F5]">
            {client.projects.map((p) => (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#FAFAFA]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <FolderKanban className="h-4 w-4" style={{ color: "var(--brand-accent)" }} />
                    <span className="text-sm font-medium text-[#09090B]">{p.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#71717A] tabular-nums">
                    {p._count.milestones} milestones · {p._count.deliverables} deliverables ·{" "}
                    {p._count.invoices} invoices · Due {formatDate(p.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.mode} />
                  <StatusBadge status={p.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
