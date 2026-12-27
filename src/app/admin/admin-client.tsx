"use client";

import * as React from "react";
import type { MemberRole, PlanType, PlatformRole } from "@prisma/client";
import {
  Activity,
  Building2,
  CheckCircle2,
  Cpu,
  CreditCard,
  Eye,
  FolderKanban,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/ui/pagination";
import { formatCurrency, formatDate, formatRelativeTime } from "@/lib/utils";

interface WorkspaceRow {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  brandColor: string;
  plan: PlanType;
  isSuspended: boolean;
  createdAt: string | Date;
  counts: { members: number; clients: number; projects: number; invoices: number };
  paidBdt: number;
  paidUsd: number;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  platformRole: PlatformRole;
  emailVerified: boolean;
  createdAt: string | Date;
  memberships: {
    id: string;
    role: MemberRole;
    workspace: { id: string; name: string; slug: string; plan: PlanType; isSuspended: boolean };
  }[];
}

interface GlobalActivityRow {
  id: string;
  action: string;
  entityType: string;
  createdAt: string | Date;
  actor: { id: string; name: string; email: string };
  workspace: { id: string; name: string; slug: string };
  project: { id: string; title: string } | null;
}

interface AdminDashboardClientProps {
  currentUserId: string;
  kpis: {
    totalWorkspaces: number;
    activeWorkspaces: number;
    suspendedWorkspaces: number;
    totalUsers: number;
    superAdminsCount: number;
    totalProjects: number;
    totalDeliverables: number;
    paidByCurrency: Record<string, number>;
    pendingByCurrency: Record<string, number>;
  };
  adapters: {
    storageDriver: string;
    emailDriver: string;
    smsDriver: string;
    cacheDriver: string;
    paymentDriver: string;
    demoMode: boolean;
  };
  workspaces: WorkspaceRow[];
  users: UserRow[];
  globalActivity: GlobalActivityRow[];
}

export function AdminDashboardClient({
  currentUserId,
  kpis,
  adapters,
  workspaces,
  users,
  globalActivity,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"workspaces" | "users" | "activity" | "system">(
    "workspaces"
  );
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [userSearch, setUserSearch] = React.useState("");
  const [toast, setToast] = React.useState<{ type: "ok" | "err"; message: string } | null>(null);

  // Create Tenant Workspace Modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [wsName, setWsName] = React.useState("");
  const [wsSlug, setWsSlug] = React.useState("");
  const [wsPlan, setWsPlan] = React.useState<PlanType>("TEAM");
  const [wsColor, setWsColor] = React.useState("#0F766E");
  const [ownerName, setOwnerName] = React.useState("");
  const [ownerEmail, setOwnerEmail] = React.useState("");
  const [ownerPassword, setOwnerPassword] = React.useState("nodly1234");
  const [creating, setCreating] = React.useState(false);

  const filteredUsers = React.useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.memberships.some((m) => m.workspace.name.toLowerCase().includes(q))
    );
  }, [users, userSearch]);

  const workspacePager = usePagination(workspaces, 8);
  const userPager = usePagination(filteredUsers, 10, userSearch);
  const activityPager = usePagination(globalActivity, 15);

  async function handleInspectWorkspace(workspaceId: string) {
    setBusyId(workspaceId);
    setToast(null);
    try {
      const res = await fetch("/api/v1/admin/switch-workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", message: data.error || "Could not switch workspace" });
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateWorkspace(
    workspaceId: string,
    payload: { plan?: PlanType; isSuspended?: boolean }
  ) {
    setBusyId(workspaceId);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/admin/workspaces/${workspaceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", message: data.error || "Update failed" });
      } else {
        setToast({ type: "ok", message: "Workspace updated & tenant cache invalidated." });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateUserRole(
    userId: string,
    payload: { platformRole?: PlatformRole; membershipId?: string; workspaceRole?: MemberRole }
  ) {
    setBusyId(userId);
    setToast(null);
    try {
      const res = await fetch(`/api/v1/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", message: data.error || "Role update failed" });
      } else {
        setToast({ type: "ok", message: "User role updated & logged in immutable audit trail." });
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setToast(null);
    try {
      const res = await fetch("/api/v1/admin/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: wsName.trim(),
          slug: wsSlug.trim(),
          plan: wsPlan,
          brandColor: wsColor.trim(),
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim(),
          ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", message: data.error || "Could not create workspace." });
      } else {
        setCreateOpen(false);
        setWsName("");
        setWsSlug("");
        setOwnerName("");
        setOwnerEmail("");
        setToast({ type: "ok", message: `Tenant workspace "${wsName}" provisioned cleanly.` });
        router.refresh();
      }
    } finally {
      setCreating(false);
    }
  }

  const paidBdt = kpis.paidByCurrency.BDT ?? 0;
  const paidUsd = kpis.paidByCurrency.USD ?? 0;

  return (
    <div className="space-y-8">
      {/* Header — Calm, zero kicker spam */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">
            Platform Control Center
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Govern tenant workspaces, subscription tiers, user roles, and infrastructure drivers.
          </p>
        </div>
        <Button variant="ink" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Provision Workspace
        </Button>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.type === "ok"
              ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
              : "border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Single Segmented Platform Metric Strip */}
      <section className="grid divide-y divide-[#E4E4E7] overflow-hidden rounded-xl border border-[#E4E4E7] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-[#71717A]">Tenant Workspaces</p>
          <p className="mt-2 text-2xl font-semibold text-[#09090B] tabular-nums">
            {kpis.totalWorkspaces}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">
            {kpis.activeWorkspaces} active · {kpis.suspendedWorkspaces} suspended
          </p>
        </div>
        <div className="p-5 sm:border-l sm:border-[#E4E4E7] lg:border-l-0">
          <p className="text-xs font-medium text-[#71717A]">Platform Users</p>
          <p className="mt-2 text-2xl font-semibold text-[#09090B] tabular-nums">
            {kpis.totalUsers}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">
            {kpis.superAdminsCount} Super Admin{kpis.superAdminsCount === 1 ? "" : "s"}
          </p>
        </div>
        <div className="p-5 sm:border-t sm:border-[#E4E4E7] lg:border-t-0">
          <p className="text-xs font-medium text-[#71717A]">Projects &amp; Assets</p>
          <p className="mt-2 text-2xl font-semibold text-[#09090B] tabular-nums">
            {kpis.totalProjects}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">{kpis.totalDeliverables} deliverables</p>
        </div>
        <div className="p-5 sm:border-l sm:border-t sm:border-[#E4E4E7] lg:border-l-0 lg:border-t-0">
          <p className="text-xs font-medium text-[#71717A]">Platform GMV (Paid)</p>
          <p className="mt-2 text-xl font-semibold text-[#09090B] tabular-nums">
            {formatCurrency(paidBdt, "BDT")}
            {paidUsd > 0 && (
              <span className="ml-1.5 text-sm font-medium text-[#71717A]">
                + {formatCurrency(paidUsd, "USD")}
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Stripe + bKash/Nagad/Bank</p>
        </div>
      </section>

      {/* Clean Underline Tabs */}
      <div className="flex flex-wrap gap-5 border-b border-[#E4E4E7]">
        {[
          { id: "workspaces" as const, label: `Workspaces (${workspaces.length})`, icon: Building2 },
          { id: "users" as const, label: `Users & Roles (${users.length})`, icon: Users },
          { id: "activity" as const, label: `Global Audit Log (${globalActivity.length})`, icon: Activity },
          { id: "system" as const, label: "System & Adapters", icon: Cpu },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-medium transition cursor-pointer ${
                active
                  ? "border-[#18181B] text-[#09090B]"
                  : "border-transparent text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: WORKSPACES */}
      {tab === "workspaces" && (
        <div className="space-y-4">
          <div className="space-y-3">
            {workspacePager.pageItems.map((ws) => (
            <Card key={ws.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: ws.brandColor }}
                  >
                    {ws.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#09090B]">{ws.name}</h3>
                      <span className="rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] text-[#52525B]">
                        /{ws.slug}
                      </span>
                      {ws.isSuspended ? (
                        <StatusBadge status="URGENT" label="SUSPENDED" />
                      ) : (
                        <StatusBadge status="ACTIVE" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#52525B]">
                      {ws.counts.members} members · {ws.counts.clients} clients ·{" "}
                      {ws.counts.projects} projects · Paid: {formatCurrency(ws.paidBdt, "BDT")}
                      {ws.paidUsd > 0 ? ` + ${formatCurrency(ws.paidUsd, "USD")}` : ""} · Created{" "}
                      {formatDate(ws.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyId === ws.id}
                    onClick={() => handleInspectWorkspace(ws.id)}
                  >
                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                    Inspect Workspace
                  </Button>

                  <Select
                    value={ws.plan}
                    disabled={busyId === ws.id}
                    onChange={(e) =>
                      handleUpdateWorkspace(ws.id, { plan: e.target.value as PlanType })
                    }
                    options={[
                      { label: "Plan: SOLO", value: "SOLO" },
                      { label: "Plan: TEAM", value: "TEAM" },
                      { label: "Plan: AGENCY", value: "AGENCY" },
                    ]}
                    className="h-9 w-36 text-xs"
                  />

                  <Button
                    size="sm"
                    variant={ws.isSuspended ? "accent" : "outline"}
                    loading={busyId === ws.id}
                    onClick={() =>
                      handleUpdateWorkspace(ws.id, { isSuspended: !ws.isSuspended })
                    }
                  >
                    {ws.isSuspended ? (
                      <>
                        <PlayCircle className="mr-1.5 h-3.5 w-3.5" />
                        Activate
                      </>
                    ) : (
                      <>
                        <PauseCircle className="mr-1.5 h-3.5 w-3.5 text-[#BE123C]" />
                        Suspend
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          </div>
          <Pagination
            page={workspacePager.page}
            totalItems={workspacePager.totalItems}
            pageSize={workspacePager.pageSize}
            onPageChange={workspacePager.setPage}
            itemLabel="workspaces"
          />
        </div>
      )}

      {/* TAB 2: USERS & ROLES */}
      {tab === "users" && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-4">
            <div>
              <CardTitle className="text-base">Platform User &amp; Role Governance</CardTitle>
              <CardDescription>
                Promote/demote workspace roles or grant Platform Super Admin access
              </CardDescription>
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, or agency..."
                className="pl-9 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[#F4F4F5]">
            {userPager.pageItems.map((u) => {
              const isSuper = u.platformRole === "SUPER_ADMIN";
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={u.name} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#09090B]">{u.name}</span>
                        {isSuper && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                            <ShieldCheck className="h-3 w-3" />
                            SUPER ADMIN
                          </span>
                        )}
                        {u.id === currentUserId && (
                          <span className="text-[11px] font-medium text-[#0F766E]">(You)</span>
                        )}
                      </div>
                      <p className="truncate font-mono text-xs text-[#52525B]">{u.email}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {u.memberships.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1"
                      >
                        <span className="text-xs font-medium text-[#52525B]">
                          {m.workspace.name}:
                        </span>
                        <select
                          aria-label={`Role for ${u.name} in ${m.workspace.name}`}
                          value={m.role}
                          disabled={busyId === u.id}
                          onChange={(e) =>
                            handleUpdateUserRole(u.id, {
                              membershipId: m.id,
                              workspaceRole: e.target.value as MemberRole,
                            })
                          }
                          className="rounded border border-[#E4E4E7] bg-white px-2 py-0.5 text-xs font-semibold text-[#09090B] focus:outline-none"
                        >
                          <option value="OWNER">OWNER</option>
                          <option value="ADMIN">ADMIN</option>
                          <option value="MEMBER">MEMBER</option>
                          <option value="CLIENT">CLIENT</option>
                        </select>
                      </div>
                    ))}

                    <Button
                      size="sm"
                      variant={isSuper ? "outline" : "secondary"}
                      disabled={busyId === u.id}
                      onClick={() =>
                        handleUpdateUserRole(u.id, {
                          platformRole: isSuper ? "USER" : "SUPER_ADMIN",
                        })
                      }
                    >
                      {isSuper ? "Revoke Super Admin" : "Make Super Admin"}
                    </Button>
                  </div>
                </div>
              );
            })}
            <div className="pt-2">
              <Pagination
                page={userPager.page}
                totalItems={userPager.totalItems}
                pageSize={userPager.pageSize}
                onPageChange={userPager.setPage}
                itemLabel="users"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: GLOBAL AUDIT LOG */}
      {tab === "activity" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cross-Tenant Immutable Audit Log</CardTitle>
            <CardDescription>
              Latest {globalActivity.length} events across every agency workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#F4F4F5]">
            {activityPager.pageItems.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#18181B] px-2 py-0.5 font-medium text-white">
                    {ev.workspace.name}
                  </span>
                  <span className="font-semibold text-[#09090B]">{ev.actor.name}</span>
                  <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px]">
                    {ev.action}
                  </span>
                  {ev.project && <span className="text-[#52525B]">· {ev.project.title}</span>}
                </div>
                <span className="text-[#A1A1AA]">{formatRelativeTime(ev.createdAt)}</span>
              </div>
            ))}
            <div className="pt-2">
              <Pagination
                page={activityPager.page}
                totalItems={activityPager.totalItems}
                pageSize={activityPager.pageSize}
                onPageChange={activityPager.setPage}
                itemLabel="events"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: SYSTEM & ADAPTERS */}
      {tab === "system" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: "Storage Adapter", env: "STORAGE_DRIVER", value: adapters.storageDriver },
            { label: "Email Adapter", env: "EMAIL_DRIVER", value: adapters.emailDriver },
            { label: "SMS Adapter", env: "SMS_DRIVER", value: adapters.smsDriver },
            { label: "Cache & Rate Limit", env: "CACHE_DRIVER", value: adapters.cacheDriver },
            { label: "Payment Adapter", env: "PAYMENT_DRIVER", value: adapters.paymentDriver },
            {
              label: "Demo Role Switcher",
              env: "NEXT_PUBLIC_DEMO_MODE",
              value: adapters.demoMode ? "ENABLED (Demo)" : "DISABLED (Production)",
            },
          ].map((item) => (
            <Card key={item.env}>
              <CardContent className="p-5">
                <p className="font-mono text-[11px] text-[#A1A1AA]">{item.env}</p>
                <p className="mt-1 text-sm font-semibold text-[#09090B]">{item.label}</p>
                <div className="mt-3">
                  <span className="inline-flex items-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs font-semibold uppercase text-[#047857]">
                    {item.value}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Agency Workspace Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Provision New Agency Workspace</DialogTitle>
            <DialogDescription>
              Creates an isolated multi-tenant workspace and assigns its initial Agency Owner.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWorkspace} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="new-ws-name">Agency Name</Label>
                <Input
                  id="new-ws-name"
                  required
                  value={wsName}
                  onChange={(e) => {
                    setWsName(e.target.value);
                    if (!wsSlug) {
                      setWsSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                      );
                    }
                  }}
                  placeholder="Dhaka Craft Studio"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="new-ws-slug">Slug</Label>
                <Input
                  id="new-ws-slug"
                  required
                  value={wsSlug}
                  onChange={(e) => setWsSlug(e.target.value)}
                  placeholder="dhaka-craft"
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="new-ws-plan">Subscription Plan</Label>
                <Select
                  id="new-ws-plan"
                  value={wsPlan}
                  onChange={(e) => setWsPlan(e.target.value as PlanType)}
                  options={[
                    { label: "SOLO", value: "SOLO" },
                    { label: "TEAM", value: "TEAM" },
                    { label: "AGENCY", value: "AGENCY" },
                  ]}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="new-ws-color">Brand Color</Label>
                <Input
                  id="new-ws-color"
                  value={wsColor}
                  onChange={(e) => setWsColor(e.target.value.toUpperCase())}
                  placeholder="#0F766E"
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <div className="border-t border-[#E4E4E7] pt-3">
              <p className="mb-2 text-xs font-semibold text-[#09090B]">Initial Workspace Owner</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="new-owner-name">Owner Name</Label>
                  <Input
                    id="new-owner-name"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Sadia Rahman"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="new-owner-email">Owner Email</Label>
                  <Input
                    id="new-owner-email"
                    type="email"
                    required
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="sadia@dhakacraft.co"
                    className="mt-1"
                  />
                </div>
              </div>
              <div className="mt-3">
                <Label htmlFor="new-owner-pass">Initial Password</Label>
                <Input
                  id="new-owner-pass"
                  type="text"
                  required
                  minLength={6}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" loading={creating}>
                Provision Workspace
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
