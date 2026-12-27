"use client";

import * as React from "react";
import {
  Bell,
  CheckCircle2,
  Globe,
  Landmark,
  Mail,
  MessageSquare,
  Palette,
  RefreshCw,
  Save,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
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
import { Skeleton } from "@/components/ui/skeleton";
import type { WorkspacePaymentSettings } from "@/lib/adapters/payment/bd-manual.driver";
import type { PlanLimitSpec } from "@/lib/plans";
import { deriveBrandPalette } from "@/lib/security";
import type { WorkspaceNotificationSettings } from "@/modules/notifications";

const PRESET_SWATCHES = [
  { name: "Deep Emerald", hex: "#0F766E" },
  { name: "Editorial Cobalt", hex: "#1D4ED8" },
  { name: "Terracotta Clay", hex: "#B45309" },
  { name: "Forest Pine", hex: "#166534" },
  { name: "Crimson Editorial", hex: "#BE123C" },
  { name: "Obsidian Ink", hex: "#18181B" },
];

interface SettingsClientProps {
  workspace: {
    id: string;
    name: string;
    slug: string;
    customDomain: string | null;
    logoUrl: string | null;
    logoSignedUrl: string | null;
    brandColor: string;
    plan: string;
    paymentSettings: WorkspacePaymentSettings;
    notificationSettings: WorkspaceNotificationSettings;
    planLimits: PlanLimitSpec;
  };
  members: {
    id: string;
    role: string;
    user: { id: string; name: string; email: string; avatarUrl: string | null };
  }[];
  currentUserId: string;
  canEdit: boolean;
  demoMode: boolean;
  sampleEmailHtml: string;
}

export function SettingsClient({
  workspace,
  members,
  currentUserId,
  canEdit,
  demoMode,
  sampleEmailHtml,
}: SettingsClientProps) {
  const router = useRouter();
  const [settingsTab, setSettingsTab] = React.useState<
    "branding" | "payments" | "notifications" | "team"
  >("branding");
  const [name, setName] = React.useState(workspace.name);
  const [brandColor, setBrandColor] = React.useState(workspace.brandColor);
  const [logoUrl, setLogoUrl] = React.useState(workspace.logoUrl ?? "");
  const [logoPreview, setLogoPreview] = React.useState(workspace.logoSignedUrl ?? "");
  const [customDomain, setCustomDomain] = React.useState(workspace.customDomain ?? "");

  // Per-workspace BD payment settings
  const [bkashTitle, setBkashTitle] = React.useState(
    workspace.paymentSettings.bkash?.accountTitle ?? workspace.name
  );
  const [bkashNumber, setBkashNumber] = React.useState(
    workspace.paymentSettings.bkash?.accountNumber ?? ""
  );
  const [bkashType, setBkashType] = React.useState(
    workspace.paymentSettings.bkash?.branchOrType ?? "Merchant Account (Payment)"
  );
  const [nagadTitle, setNagadTitle] = React.useState(
    workspace.paymentSettings.nagad?.accountTitle ?? workspace.name
  );
  const [nagadNumber, setNagadNumber] = React.useState(
    workspace.paymentSettings.nagad?.accountNumber ?? ""
  );
  const [bankTitle, setBankTitle] = React.useState(
    workspace.paymentSettings.bank?.accountTitle ?? workspace.name
  );
  const [bankNumber, setBankNumber] = React.useState(
    workspace.paymentSettings.bank?.accountNumber ?? ""
  );
  const [bankBranch, setBankBranch] = React.useState(
    workspace.paymentSettings.bank?.branchOrType ?? ""
  );

  // Per-workspace Notification & SMS preferences
  const [notifPrefs, setNotifPrefs] = React.useState<WorkspaceNotificationSettings>(
    workspace.notificationSettings
  );
  const [outbox, setOutbox] = React.useState<{
    emailDriver: string;
    smsDriver: string;
    emails: { id: string; to: string; subject: string; html: string; sentAt: string }[];
    sms: { id: string; to: string; message: string; sentAt: string }[];
  } | null>(null);
  const [selectedEmailHtml, setSelectedEmailHtml] = React.useState<string>(sampleEmailHtml);
  const [selectedEmailLabel, setSelectedEmailLabel] = React.useState<string>(
    "Sample Branded Deliverable Email"
  );
  const [loadingOutbox, setLoadingOutbox] = React.useState(false);

  const loadOutbox = React.useCallback(async () => {
    if (!demoMode || !canEdit) return;
    setLoadingOutbox(true);
    try {
      const res = await fetch("/api/v1/notifications/outbox", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setOutbox(json.data);
          if (json.data.emails?.[0]) {
            setSelectedEmailHtml(json.data.emails[0].html);
            setSelectedEmailLabel(json.data.emails[0].subject);
          }
        }
      }
    } finally {
      setLoadingOutbox(false);
    }
  }, [demoMode, canEdit]);

  React.useEffect(() => {
    if (settingsTab === "notifications" && demoMode && canEdit) {
      void loadOutbox();
    }
  }, [settingsTab, demoMode, canEdit, loadOutbox]);

  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Team Invite Modal
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const memberPager = usePagination(members, 10);
  const [inviteName, setInviteName] = React.useState("");
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"MEMBER" | "ADMIN">("MEMBER");
  const [invitePassword, setInvitePassword] = React.useState("nodly1234");
  const [inviting, setInviting] = React.useState(false);
  const [busyMemberId, setBusyMemberId] = React.useState<string | null>(null);

  const logoInputRef = React.useRef<HTMLInputElement | null>(null);
  const previewPalette = React.useMemo(() => deriveBrandPalette(brandColor), [brandColor]);

  React.useEffect(() => {
    if (/^#[0-9A-Fa-f]{6}$/.test(brandColor)) {
      document.documentElement.style.setProperty("--brand-accent", previewPalette.accent);
      document.documentElement.style.setProperty(
        "--brand-accent-hover",
        previewPalette.accentHover
      );
      document.documentElement.style.setProperty(
        "--brand-accent-soft",
        previewPalette.accentSoft
      );
    }
  }, [brandColor, previewPalette]);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    setUploadingLogo(true);
    setError(null);
    try {
      const presignRes = await fetch("/api/v1/storage/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || "image/png",
          fileSize: file.size,
          folder: "branding",
        }),
      });
      const presign = await presignRes.json();
      if (!presignRes.ok || !presign.uploadUrl || !presign.fileKey) {
        throw new Error(presign.error || "Could not prepare logo upload.");
      }

      const putRes = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("Logo file upload failed.");
      }

      setLogoUrl(presign.fileKey);
      setLogoPreview(presign.downloadUrl || URL.createObjectURL(file));
      setSaved("Logo uploaded — click Save Settings to apply across portal.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setSaved(null);
    setError(null);
    try {
      const res = await fetch("/api/v1/workspace/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          brandColor: brandColor.trim(),
          logoUrl: logoUrl.trim() || null,
          customDomain: customDomain.trim() || null,
          paymentSettings: {
            bkash: bkashNumber.trim()
              ? {
                  accountTitle: bkashTitle.trim() || name.trim(),
                  accountNumber: bkashNumber.trim(),
                  branchOrType: bkashType.trim() || "Merchant Account",
                }
              : undefined,
            nagad: nagadNumber.trim()
              ? {
                  accountTitle: nagadTitle.trim() || name.trim(),
                  accountNumber: nagadNumber.trim(),
                  branchOrType: "Merchant Account",
                }
              : undefined,
            bank: bankNumber.trim()
              ? {
                  accountTitle: bankTitle.trim() || name.trim(),
                  accountNumber: bankNumber.trim(),
                  branchOrType: bankBranch.trim(),
                }
              : undefined,
          },
          notificationSettings: notifPrefs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save settings.");
      } else {
        setSaved("Branding & BD payment accounts saved and synced across workspace.");
        router.refresh();
      }
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/workspace/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inviteName.trim(),
          email: inviteEmail.trim(),
          role: inviteRole,
          password: invitePassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not invite team member.");
      } else {
        setInviteOpen(false);
        setInviteName("");
        setInviteEmail("");
        setSaved(`Invited ${inviteName.trim()} as ${inviteRole}.`);
        router.refresh();
      }
    } finally {
      setInviting(false);
    }
  }

  async function handleMemberRoleChange(memberId: string, role: "ADMIN" | "MEMBER") {
    setBusyMemberId(memberId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspace/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update role.");
      } else {
        router.refresh();
      }
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(memberId: string) {
    setBusyMemberId(memberId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/workspace/members/${memberId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not remove member.");
      } else {
        router.refresh();
      }
    } finally {
      setBusyMemberId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Calm Header + Progressive Disclosure Tabs (eliminates 20-input scroll wall) */}
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#09090B]">Settings</h1>
        <p className="mt-1 text-sm text-[#52525B]">
          White-label branding, per-workspace Bangladesh payment accounts, and team access.
        </p>

        <div className="mt-5 flex flex-wrap gap-5 border-b border-[#E4E4E7]">
          {[
            { id: "branding" as const, label: "White-Label Branding", icon: Palette },
            { id: "payments" as const, label: "BD Payment Accounts", icon: Smartphone },
            { id: "notifications" as const, label: "Notifications & SMS", icon: Bell },
            { id: "team" as const, label: `Team & Plan (${members.length})`, icon: Users },
          ].map((t) => {
            const Icon = t.icon;
            const active = settingsTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSettingsTab(t.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "border-[#18181B] text-[#09090B]"
                    : "border-transparent text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs font-medium text-[#BE123C]">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-medium text-[#047857]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saved}</span>
        </div>
      )}

      {/* TAB 1: BRANDING + LIVE PREVIEW */}
      {settingsTab === "branding" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="space-y-6 lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Brand Identity</CardTitle>
                <CardDescription>
                  Overrides CSS tokens across your Agency Workspace, Client Portal, and Branded
                  Login URL.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <Label htmlFor="ws-name">Workspace Name</Label>
                  <Input
                    id="ws-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canEdit}
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="ws-color">Brand Accent Hex (`--brand-accent`)</Label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(brandColor) ? brandColor : "#0F766E"}
                      onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                      disabled={!canEdit}
                      className="h-10 w-12 cursor-pointer rounded-lg border border-[#E4E4E7] bg-white p-1"
                    />
                    <Input
                      id="ws-color"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value.toUpperCase())}
                      disabled={!canEdit}
                      placeholder="#0F766E"
                      className="max-w-[160px] font-mono"
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {PRESET_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => setBrandColor(s.hex)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#52525B] hover:border-[#18181B] hover:text-[#09090B] cursor-pointer"
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: s.hex }}
                        />
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="ws-logo">Studio Logo</Label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!canEdit}
                      loading={uploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                      Upload Logo
                    </Button>
                    <Input
                      id="ws-logo"
                      value={logoUrl}
                      onChange={(e) => {
                        setLogoUrl(e.target.value);
                        if (e.target.value.startsWith("https://")) {
                          setLogoPreview(e.target.value);
                        }
                      }}
                      disabled={!canEdit}
                      placeholder="Or paste https://... logo URL"
                      className="flex-1 min-w-[200px]"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="ws-domain">
                    Custom Portal Domain{" "}
                    {!workspace.planLimits.customDomainAllowed && (
                      <span className="ml-1 text-[11px] text-[#B45309]">(Requires AGENCY plan)</span>
                    )}
                  </Label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#A1A1AA]" />
                    <Input
                      id="ws-domain"
                      value={customDomain}
                      onChange={(e) => setCustomDomain(e.target.value)}
                      disabled={!canEdit || !workspace.planLimits.customDomainAllowed}
                      placeholder="portal.studiokotha.com"
                    />
                  </div>
                </div>

                {canEdit && (
                  <Button type="submit" variant="accent" loading={saving}>
                    <Save className="mr-1.5 h-4 w-4" />
                    Save Branding
                  </Button>
                )}
              </CardContent>
            </Card>
          </form>

          <div className="lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Live Client Portal Preview</CardTitle>
                <CardDescription>Gallery Canvas preserves contrast at any brand hue</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4">
                  <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                    <div className="flex items-center gap-2">
                      {logoPreview ? (
                        <img
                          src={logoPreview}
                          alt={name}
                          className="h-7 w-7 rounded-md border border-[#E4E4E7] object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold text-white"
                          style={{ backgroundColor: previewPalette.accent }}
                        >
                          {(name || "N").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="text-sm font-semibold text-[#09090B]">
                        {name || "Workspace"}
                      </span>
                    </div>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: previewPalette.accentSoft,
                        color: previewPalette.accent,
                      }}
                    >
                      Client Portal
                    </span>
                  </div>
                  <div className="mt-4 space-y-2.5">
                    <div className="h-1.5 w-2/3 rounded-full bg-[#E4E4E7]">
                      <div
                        className="h-full w-3/4 rounded-full"
                        style={{ backgroundColor: previewPalette.accent }}
                      />
                    </div>
                    <button
                      type="button"
                      className="w-full rounded-lg py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: previewPalette.accent }}
                    >
                      Give the Nod (Approve Deliverable)
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: PER-WORKSPACE BD PAYMENT ACCOUNTS */}
      {settingsTab === "payments" && (
        <form onSubmit={handleSave} className="max-w-3xl">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bangladesh Local Payment Accounts</CardTitle>
              <CardDescription>
                Shown exclusively to {workspace.name}&apos;s clients when settling BDT invoices via
                bKash, Nagad, or Bank Transfer.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#09090B]">bKash Account</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label className="text-[11px]">Account Title</Label>
                    <Input
                      value={bkashTitle}
                      onChange={(e) => setBkashTitle(e.target.value)}
                      disabled={!canEdit}
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">bKash Number</Label>
                    <Input
                      value={bkashNumber}
                      onChange={(e) => setBkashNumber(e.target.value)}
                      disabled={!canEdit}
                      placeholder="017XX-XXXXXX"
                      className="mt-1 h-9 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Account Type</Label>
                    <Input
                      value={bkashType}
                      onChange={(e) => setBkashType(e.target.value)}
                      disabled={!canEdit}
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#09090B]">Nagad Account</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-[11px]">Account Title</Label>
                    <Input
                      value={nagadTitle}
                      onChange={(e) => setNagadTitle(e.target.value)}
                      disabled={!canEdit}
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Nagad Number</Label>
                    <Input
                      value={nagadNumber}
                      onChange={(e) => setNagadNumber(e.target.value)}
                      disabled={!canEdit}
                      placeholder="018XX-XXXXXX"
                      className="mt-1 h-9 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#09090B]">
                  <Landmark className="h-3.5 w-3.5 text-[#52525B]" />
                  <span>Bank Transfer (BEFTN / NPSB)</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-[11px]">Account Name</Label>
                    <Input
                      value={bankTitle}
                      onChange={(e) => setBankTitle(e.target.value)}
                      disabled={!canEdit}
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Account Number</Label>
                    <Input
                      value={bankNumber}
                      onChange={(e) => setBankNumber(e.target.value)}
                      disabled={!canEdit}
                      className="mt-1 h-9 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px]">Bank, Branch &amp; Routing Number</Label>
                    <Input
                      value={bankBranch}
                      onChange={(e) => setBankBranch(e.target.value)}
                      disabled={!canEdit}
                      placeholder="BRAC Bank PLC • Gulshan-1 Branch (Routing: 060261729)"
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
              </div>

              {canEdit ? (
                <Button type="submit" variant="accent" loading={saving}>
                  <Save className="mr-1.5 h-4 w-4" />
                  Save Payment Accounts
                </Button>
              ) : (
                <p className="text-xs text-[#71717A]">
                  Only Workspace Owners &amp; Admins can edit payment accounts.
                </p>
              )}
            </CardContent>
          </Card>
        </form>
      )}

      {/* TAB 3: NOTIFICATIONS, SMS & LIVE EMAIL TEMPLATE PREVIEW */}
      {settingsTab === "notifications" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="space-y-6 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Delivery Channels</CardTitle>
                <CardDescription>
                  Control Email, Bangladesh/Global SMS, and In-App Bell notifications for{" "}
                  {workspace.name}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {(
                  [
                    {
                      key: "inAppEnabled",
                      label: "In-App Notification Bell",
                      desc: "Real-time unread badge across Agency Workspace & Client Portal.",
                    },
                    {
                      key: "emailEnabled",
                      label: "White-Labeled HTML Emails",
                      desc: "Responsive Calm Ink emails via Resend (or Console in demo mode).",
                    },
                    {
                      key: "smsEnabled",
                      label: "SMS Alerts (Bangladesh + Global)",
                      desc: "Instant SMS to client phone & agency phone via Twilio or BD Gateway.",
                    },
                  ] as const
                ).map((ch) => (
                  <label
                    key={ch.key}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#09090B]">{ch.label}</p>
                      <p className="mt-0.5 text-[11px] text-[#71717A]">{ch.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(notifPrefs[ch.key])}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setNotifPrefs((prev) => ({ ...prev, [ch.key]: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 accent-[var(--brand-accent)]"
                    />
                  </label>
                ))}

                <div>
                  <Label htmlFor="agency-sms-phone">Agency Urgent SMS Phone (Optional)</Label>
                  <Input
                    id="agency-sms-phone"
                    value={notifPrefs.agencyAlertPhone}
                    onChange={(e) =>
                      setNotifPrefs((prev) => ({ ...prev, agencyAlertPhone: e.target.value }))
                    }
                    disabled={!canEdit}
                    placeholder="+880 1711-000000"
                    className="mt-1.5 font-mono text-xs"
                  />
                  <p className="mt-1 text-[11px] text-[#71717A]">
                    Receives instant SMS when a client approves artwork or submits bKash/Nagad proof.
                  </p>
                </div>

                <div className="border-t border-[#E4E4E7] pt-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[#09090B]">Event Triggers</p>
                  {(
                    [
                      { key: "onDeliverableReady", label: "Deliverable uploaded or sent to review" },
                      { key: "onApprovalDecision", label: "Client Give the Nod / Revision Request" },
                      { key: "onAnnotationAdded", label: "New visual coordinate pin dropped" },
                      { key: "onCommentAdded", label: "Project comments & replies" },
                      { key: "onInvoiceEvents", label: "Invoices issued, BD proofs & paid receipts" },
                    ] as const
                  ).map((ev) => (
                    <label
                      key={ev.key}
                      className="flex items-center justify-between gap-2 text-xs text-[#52525B] cursor-pointer"
                    >
                      <span>{ev.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(notifPrefs[ev.key])}
                        disabled={!canEdit}
                        onChange={(e) =>
                          setNotifPrefs((prev) => ({ ...prev, [ev.key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[var(--brand-accent)]"
                      />
                    </label>
                  ))}
                </div>

                {canEdit && (
                  <Button type="submit" variant="accent" loading={saving} className="w-full">
                    <Save className="mr-1.5 h-4 w-4" />
                    Save Notification Preferences
                  </Button>
                )}
              </CardContent>
            </Card>
          </form>

          {/* Right Column: Live Email Template Preview + Dev SMS Outbox */}
          <div className="space-y-5 lg:col-span-7">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4" style={{ color: "var(--brand-accent)" }} />
                    <CardTitle className="text-base">Branded Email Template Preview</CardTitle>
                  </div>
                  <CardDescription className="mt-0.5 truncate text-xs">
                    {selectedEmailLabel}
                  </CardDescription>
                </div>
                {demoMode && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={loadingOutbox}
                    onClick={() => void loadOutbox()}
                  >
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Refresh Outbox
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {outbox && outbox.emails.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEmailHtml(sampleEmailHtml);
                        setSelectedEmailLabel("Sample Branded Deliverable Email");
                      }}
                      className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#52525B] hover:text-[#09090B] cursor-pointer"
                    >
                      Sample Template
                    </button>
                    {outbox.emails.slice(0, 5).map((em) => (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => {
                          setSelectedEmailHtml(em.html);
                          setSelectedEmailLabel(`To ${em.to} · ${em.subject}`);
                        }}
                        className="max-w-[200px] truncate rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#09090B] hover:border-[var(--brand-accent)] cursor-pointer"
                      >
                        {em.subject}
                      </button>
                    ))}
                  </div>
                )}

                <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#FAFAFA]">
                  <iframe
                    title="Branded HTML Email Preview"
                    srcDoc={selectedEmailHtml}
                    sandbox=""
                    className="h-[460px] w-full bg-[#FAFAFA]"
                  />
                </div>
              </CardContent>
            </Card>

            {demoMode && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#52525B]" />
                      <CardTitle className="text-sm">Recent SMS Dispatches (Console Outbox)</CardTitle>
                    </div>
                    <span className="rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-[10px] uppercase text-[#52525B]">
                      SMS_DRIVER={outbox?.smsDriver ?? "console"}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingOutbox && !outbox ? (
                    <div className="space-y-3 py-2" aria-busy="true">
                      <Skeleton className="h-10 w-full rounded-lg" />
                      <Skeleton className="h-10 w-full rounded-lg" />
                    </div>
                  ) : !outbox || outbox.sms.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#71717A]">
                      No SMS dispatched yet in this session. Upload a deliverable or mark a BDT
                      invoice paid to see live SMS payloads appear here.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F4F4F5]">
                      {outbox.sms.slice(0, 6).map((s) => (
                        <div key={s.id} className="py-2.5 text-xs">
                          <div className="flex items-center justify-between font-mono text-[11px] text-[#71717A]">
                            <span>To: {s.to}</span>
                            <span>{new Date(s.sentAt).toLocaleTimeString()}</span>
                          </div>
                          <p className="mt-1 text-[#09090B]">{s.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TEAM & PLAN QUOTAS */}
      {settingsTab === "team" && (
        <div className="max-w-3xl space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-base">Team &amp; Access Control</CardTitle>
                <CardDescription className="mt-1">
                  Plan: <span className="font-mono font-semibold">{workspace.plan}</span> ·{" "}
                  {workspace.planLimits.maxMembers ?? "Unlimited"} agency seats ·{" "}
                  {workspace.planLimits.maxActiveProjects ?? "Unlimited"} projects ·{" "}
                  {workspace.planLimits.maxClients ?? "Unlimited"} clients
                </CardDescription>
              </div>
              {canEdit && (
                <Button size="sm" variant="ink" onClick={() => setInviteOpen(true)}>
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                  Invite Teammate
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-[#F4F4F5] border-t border-[#E4E4E7]">
                {memberPager.pageItems.map((m) => {
                  const isEditableSeat =
                    canEdit &&
                    m.role !== "OWNER" &&
                    m.role !== "CLIENT" &&
                    m.user.id !== currentUserId;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-6 py-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={m.user.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#09090B]">
                            {m.user.name}
                          </p>
                          <p className="truncate font-mono text-xs text-[#71717A]">
                            {m.user.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isEditableSeat ? (
                          <>
                            <select
                              aria-label={`Role for ${m.user.name}`}
                              value={m.role}
                              disabled={busyMemberId === m.id}
                              onChange={(e) =>
                                handleMemberRoleChange(m.id, e.target.value as "ADMIN" | "MEMBER")
                              }
                              className="rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-xs font-medium text-[#09090B]"
                            >
                              <option value="ADMIN">ADMIN</option>
                              <option value="MEMBER">MEMBER</option>
                            </select>
                            <button
                              type="button"
                              disabled={busyMemberId === m.id}
                              onClick={() => handleRemoveMember(m.id)}
                              title="Remove team member"
                              className="rounded p-1.5 text-[#A1A1AA] hover:bg-[#FFF1F2] hover:text-[#BE123C] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <StatusBadge status={m.role} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {memberPager.totalPages > 1 && (
                <div className="px-6 pb-4">
                  <Pagination
                    page={memberPager.page}
                    totalItems={memberPager.totalItems}
                    pageSize={memberPager.pageSize}
                    onPageChange={memberPager.setPage}
                    alwaysShow={false}
                    itemLabel="members"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 text-xs text-[#52525B]">
            <Shield className="h-4 w-4 shrink-0 text-[#71717A]" />
            <span>
              All API routes enforce workspace-scoped RBAC and server-side plan limits automatically.
            </span>
          </div>
        </div>
      )}

      {/* Invite Team Member Modal */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Agency Teammate</DialogTitle>
            <DialogDescription>
              Add a designer, developer, or project admin to {workspace.name}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInviteMember} className="space-y-4">
            <div>
              <Label htmlFor="inv-name">Full Name</Label>
              <Input
                id="inv-name"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Farhan Kabir"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="inv-email">Work Email</Label>
              <Input
                id="inv-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="farhan@studiokotha.com"
                className="mt-1"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="inv-role">Workspace Role</Label>
                <Select
                  id="inv-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}
                  options={[
                    { label: "Team Member", value: "MEMBER" },
                    { label: "Workspace Admin", value: "ADMIN" },
                  ]}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="inv-pass">Temp Password</Label>
                <Input
                  id="inv-pass"
                  required
                  minLength={6}
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  className="mt-1 font-mono"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" loading={inviting}>
                Send Invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
