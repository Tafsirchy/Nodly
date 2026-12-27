"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2, Mail, Plus, Search, Send, Users } from "lucide-react";
import Link from "next/link";
import { NewClientModal } from "@/components/features/project-forms";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";

interface ClientListItem {
  id: string;
  name: string;
  companyName: string | null;
  email: string;
  phone: string | null;
  createdAt: string | Date;
  projects: { id: string; title: string; status: string; mode: string }[];
  _count: { projects: number };
}

export function ClientsClient({ clients }: { clients: ClientListItem[] }) {
  const [openCreate, setOpenCreate] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [invitingId, setInvitingId] = React.useState<string | null>(null);
  const [inviteToast, setInviteToast] = React.useState<{
    email: string;
    devMagicLink?: string;
  } | null>(null);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.companyName && c.companyName.toLowerCase().includes(q))
    );
  }, [clients, searchQuery]);

  const pager = usePagination(filtered, 8, searchQuery);

  async function handleInvite(clientId: string, email: string) {
    setInvitingId(clientId);
    setInviteToast(null);
    try {
      const res = await fetch(`/api/v1/clients/${clientId}/invite`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        setInviteToast({ email, devMagicLink: data.devMagicLink });
      }
    } finally {
      setInvitingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">Clients</h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Invite clients to their passwordless portal and monitor active engagements.
          </p>
        </div>

        <Button variant="ink" onClick={() => setOpenCreate(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Client
        </Button>
      </div>

      {inviteToast && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#047857]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Magic sign-in link dispatched to <strong>{inviteToast.email}</strong>.
            </span>
          </div>
          {inviteToast.devMagicLink && (
            <a
              href={inviteToast.devMagicLink}
              className="rounded-md bg-[#047857] px-2.5 py-1 font-medium text-white hover:bg-[#065F46]"
            >
              Open Dev Magic Link →
            </a>
          )}
        </div>
      )}

      {clients.length > 0 && (
        <div className="relative max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#A1A1AA]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clients by name, company, email..."
            className="h-8.5 pl-8 text-xs"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title={clients.length === 0 ? "No clients yet" : "No matching clients"}
          description={
            clients.length === 0
              ? "Add your first client to generate a passwordless portal link and assign projects."
              : "Try a different name, company, or email search."
          }
          action={
            clients.length === 0 ? (
              <Button variant="ink" onClick={() => setOpenCreate(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add Client
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {pager.pageItems.map((client) => (
            <Card key={client.id} className="transition hover:border-[#D4D4D8]">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={client.name} size="md" />
                    <div className="min-w-0">
                      <Link
                        href={`/clients/${client.id}`}
                        className="truncate text-sm font-semibold text-[#09090B] hover:underline"
                      >
                        {client.name}
                      </Link>
                      <p className="truncate text-xs text-[#52525B]">
                        {client.companyName || "Independent Client"}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-0.5 text-[11px] font-medium text-[#52525B]">
                    {client._count.projects} project{client._count.projects === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52525B]">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <Mail className="h-3.5 w-3.5 text-[#A1A1AA]" />
                    {client.email}
                  </span>
                  {client.phone && <span>{client.phone}</span>}
                  <span>Added {formatDate(client.createdAt)}</span>
                </div>

                {client.projects.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F4F4F5] pt-3.5">
                    {client.projects.slice(0, 3).map((p) => (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-xs text-[#09090B] hover:bg-white"
                      >
                        <span className="max-w-[160px] truncate">{p.title}</span>
                        <StatusBadge status={p.mode} />
                      </Link>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-[#F4F4F5] pt-3.5">
                  <Button
                    size="sm"
                    variant="outline"
                    loading={invitingId === client.id}
                    onClick={() => handleInvite(client.id, client.email)}
                  >
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    Send Magic Link
                  </Button>
                  <Link
                    href={`/clients/${client.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                    style={{ color: "var(--brand-accent)" }}
                  >
                    Client Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
          </div>

          <Pagination
            page={pager.page}
            totalItems={pager.totalItems}
            pageSize={pager.pageSize}
            onPageChange={pager.setPage}
            itemLabel="clients"
          />
        </div>
      )}

      <NewClientModal open={openCreate} onOpenChange={setOpenCreate} />
    </div>
  );
}
