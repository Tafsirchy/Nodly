"use client";

import * as React from "react";
import type {
  CommentVisibility,
  DeliverableStatus,
  DeliverableType,
  InvoiceStatus,
  MemberRole,
  MilestoneStatus,
  PaymentMethod,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileDown,
  GitCompare,
  Layers,
  ListChecks,
  Lock,
  MessageSquare,
  MousePointerClick,
  Plus,
  Send,
  Settings2,
  ThumbsUp,
  Upload,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QuickVerifyInvoiceButton } from "@/app/(dashboard)/dashboard/dashboard-actions";
import { CommentThread } from "@/components/features/comment-thread";
import { VisualAnnotator } from "@/components/features/visual-annotator";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";

// Lazy-load heavy modals & version comparison slider on demand to shrink initial workspace JS
const VersionCompareSlider = dynamic(
  () =>
    import("@/components/features/version-compare-slider").then(
      (m) => m.VersionCompareSlider
    ),
  {
    loading: () => (
      <div className="overflow-hidden rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-44 rounded-lg" />
          <Skeleton className="h-7 w-28 rounded-lg" />
        </div>
        <Skeleton className="aspect-[16/10] w-full rounded-lg" />
      </div>
    ),
  }
);

const ApprovalModal = dynamic(
  () => import("@/components/features/approval-modal").then((m) => m.ApprovalModal)
);

const DeliverableUploadModal = dynamic(
  () =>
    import("@/components/features/deliverable-upload-modal").then(
      (m) => m.DeliverableUploadModal
    )
);

const InvoiceUploader = dynamic(
  () => import("@/components/features/invoice-uploader").then((m) => m.InvoiceUploader)
);

const NewInvoiceModal = dynamic(
  () => import("@/components/features/project-forms").then((m) => m.NewInvoiceModal)
);
import type {
  BdManualMethod,
  BdPaymentInstruction,
} from "@/lib/adapters/payment/bd-manual.driver";
import { formatCurrency, formatDate, formatRelativeTime } from "@/lib/utils";

export type WorkspaceTab = "deliverables" | "milestones" | "invoices" | "discussion";

export interface ProjectWorkspaceData {
  id: string;
  title: string;
  description: string | null;
  mode: string;
  status: string;
  maxRevisions: number;
  usedRevisions: number;
  stagingUrl: string | null;
  retainerHours: number | null;
  dueDate: string | Date | null;
  client: {
    id: string;
    name: string;
    companyName: string | null;
    email: string;
  };
  milestones: {
    id: string;
    title: string;
    order: number;
    dueDate: string | Date | null;
    status: MilestoneStatus;
    tasks: {
      id: string;
      title: string;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string | Date | null;
      assignee: { id: string; name: string; avatarUrl: string | null } | null;
    }[];
  }[];
  deliverables: {
    id: string;
    title: string;
    description: string | null;
    type: DeliverableType;
    currentVersion: number;
    status: DeliverableStatus;
    isLocked: boolean;
    versions: {
      id: string;
      versionNumber: number;
      fileKey: string;
      fileName: string | null;
      fileSize: number | null;
      mimeType: string | null;
      changelog: string | null;
      signedUrl: string;
      createdAt: string | Date;
      uploadedBy: { id: string; name: string };
      annotations: {
        id: string;
        versionId: string;
        xPercent: number;
        yPercent: number;
        content: string;
        isResolved: boolean;
        createdAt: string | Date;
        author: { id: string; name: string; avatarUrl: string | null };
      }[];
    }[];
    approvals: {
      id: string;
      decision: string;
      reason: string | null;
      createdAt: string | Date;
      reviewer: { id: string; name: string };
      version: { id: string; versionNumber: number };
    }[];
  }[];
  comments: {
    id: string;
    body: string;
    visibility: CommentVisibility;
    createdAt: string | Date;
    deliverableId: string | null;
    author: { id: string; name: string; avatarUrl: string | null };
  }[];
  invoices: {
    id: string;
    invoiceNumber: string;
    description: string | null;
    amount: number;
    currency: string;
    paymentMethod: PaymentMethod;
    trxId: string | null;
    proofSignedUrl: string | null;
    rejectionNote: string | null;
    status: InvoiceStatus;
    dueDate: string | Date;
    paidAt: string | Date | null;
  }[];
  timeEntries?: {
    id: string;
    hours: number;
    description: string;
    loggedDate: string | Date;
    user: { id: string; name: string; avatarUrl: string | null };
  }[];
  loggedHoursTotal?: number;
  bdPaymentInstructions?: Record<BdManualMethod, BdPaymentInstruction>;
  agencyMembers?: { id: string; name: string; email: string; avatarUrl: string | null }[];
}

interface ProjectWorkspaceViewProps {
  project: ProjectWorkspaceData;
  viewerRole: MemberRole;
  initialTab?: WorkspaceTab;
  initialDeliverableId?: string;
  backHref: string;
  backLabel: string;
}

export function ProjectWorkspaceView({
  project,
  viewerRole,
  initialTab = "deliverables",
  initialDeliverableId,
  backHref,
  backLabel,
}: ProjectWorkspaceViewProps) {
  const router = useRouter();
  const isAgency = viewerRole !== "CLIENT";
  const canVerifyInvoices = viewerRole === "OWNER" || viewerRole === "ADMIN";

  const [tab, setTab] = React.useState<WorkspaceTab>(initialTab);
  const [selectedDeliverableId, setSelectedDeliverableId] = React.useState<string>(
    initialDeliverableId || project.deliverables[0]?.id || ""
  );
  const [reviewMode, setReviewMode] = React.useState<"annotate" | "compare">("annotate");

  const activeDeliverable =
    project.deliverables.find((d) => d.id === selectedDeliverableId) ??
    project.deliverables[0] ??
    null;

  const [selectedVersionId, setSelectedVersionId] = React.useState<string>(
    activeDeliverable?.versions[0]?.id ?? ""
  );

  React.useEffect(() => {
    if (activeDeliverable) {
      const stillExists = activeDeliverable.versions.some((v) => v.id === selectedVersionId);
      if (!stillExists) {
        setSelectedVersionId(activeDeliverable.versions[0]?.id ?? "");
      }
      if (activeDeliverable.versions.length < 2 && reviewMode === "compare") {
        setReviewMode("annotate");
      }
    }
  }, [activeDeliverable, selectedVersionId, reviewMode]);

  const activeVersion =
    activeDeliverable?.versions.find((v) => v.id === selectedVersionId) ??
    activeDeliverable?.versions[0] ??
    null;

  // Modals & Section Pagination
  const timeEntriesPager = usePagination(project.timeEntries ?? [], 8, project.id);
  const invoicesPager = usePagination(project.invoices, 8, project.id);
  const [uploadModalOpen, setUploadModalOpen] = React.useState(false);
  const [uploadTargetDeliverable, setUploadTargetDeliverable] = React.useState<{
    id: string;
    title: string;
    currentVersion: number;
    type: DeliverableType;
  } | null>(null);
  const [approvalOpen, setApprovalOpen] = React.useState(false);
  const [newInvoiceOpen, setNewInvoiceOpen] = React.useState(false);
  const [payInvoice, setPayInvoice] = React.useState<ProjectWorkspaceData["invoices"][number] | null>(
    null
  );

  // Quick Milestone / Task creation state
  const [newMilestoneTitle, setNewMilestoneTitle] = React.useState("");
  const [addingMilestone, setAddingMilestone] = React.useState(false);
  const [taskInputs, setTaskInputs] = React.useState<Record<string, string>>({});
  const [taskPriorities, setTaskPriorities] = React.useState<Record<string, TaskPriority>>({});
  const [taskAssignees, setTaskAssignees] = React.useState<Record<string, string>>({});
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const [sendingToReview, setSendingToReview] = React.useState(false);
  const [sendingInvoiceId, setSendingInvoiceId] = React.useState<string | null>(null);

  // Project Settings Modal state (OWNER / ADMIN)
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState(project.title);
  const [editDescription, setEditDescription] = React.useState(project.description ?? "");
  const [editStatus, setEditStatus] = React.useState<ProjectStatus>(
    project.status as ProjectStatus
  );
  const [editMaxRevisions, setEditMaxRevisions] = React.useState(String(project.maxRevisions));
  const [editStagingUrl, setEditStagingUrl] = React.useState(project.stagingUrl ?? "");
  const [editRetainerHours, setEditRetainerHours] = React.useState(
    project.retainerHours ? String(project.retainerHours) : ""
  );
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [settingsError, setSettingsError] = React.useState<string | null>(null);

  // Retainer Time Entry state
  const [logHours, setLogHours] = React.useState("");
  const [logDesc, setLogDesc] = React.useState("");
  const [loggingTime, setLoggingTime] = React.useState(false);
  const [timeError, setTimeError] = React.useState<string | null>(null);

  async function handleSaveProjectSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsError(null);
    try {
      const res = await fetch(`/api/v1/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDescription.trim() || null,
          status: editStatus,
          maxRevisions: Math.max(0, Number(editMaxRevisions) || 0),
          stagingUrl: editStagingUrl.trim() || null,
          retainerHours: editRetainerHours.trim() ? Number(editRetainerHours) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsError(data.error || "Could not update project settings.");
        return;
      }
      setSettingsOpen(false);
      router.refresh();
    } catch {
      setSettingsError("Network error saving project settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleLogTimeEntry(e: React.FormEvent) {
    e.preventDefault();
    const h = Number(logHours);
    if (!Number.isFinite(h) || h <= 0 || !logDesc.trim()) return;
    setLoggingTime(true);
    setTimeError(null);
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/time-entries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours: h, description: logDesc.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTimeError(data.error || "Could not log time entry.");
        return;
      }
      setLogHours("");
      setLogDesc("");
      React.startTransition(() => router.refresh());
    } finally {
      setLoggingTime(false);
    }
  }

  async function handleSendDraftInvoice(invoiceId: string) {
    setSendingInvoiceId(invoiceId);
    try {
      await fetch(`/api/v1/invoices/${invoiceId}/send`, { method: "PATCH" });
      React.startTransition(() => router.refresh());
    } finally {
      setSendingInvoiceId(null);
    }
  }

  async function handleSendToReview(deliverableId: string) {
    setSendingToReview(true);
    try {
      await fetch(`/api/v1/deliverables/${deliverableId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "IN_REVIEW" }),
      });
      React.startTransition(() => router.refresh());
    } finally {
      setSendingToReview(false);
    }
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;
    setAddingMilestone(true);
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newMilestoneTitle.trim() }),
      });
      if (res.ok) {
        setNewMilestoneTitle("");
        React.startTransition(() => router.refresh());
      }
    } finally {
      setAddingMilestone(false);
    }
  }

  async function handleAddTask(milestoneId: string) {
    const title = (taskInputs[milestoneId] || "").trim();
    if (!title) return;
    setBusyTaskId(milestoneId);
    try {
      const res = await fetch(`/api/v1/projects/${project.id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          milestoneId,
          title,
          priority: taskPriorities[milestoneId] || "MEDIUM",
          assigneeId: taskAssignees[milestoneId] || null,
        }),
      });
      if (res.ok) {
        setTaskInputs((prev) => ({ ...prev, [milestoneId]: "" }));
        React.startTransition(() => router.refresh());
      }
    } finally {
      setBusyTaskId(null);
    }
  }

  // Optimistic task status overrides for 0ms checkbox clicks
  const [optimisticTaskStatus, setOptimisticTaskStatus] = React.useState<
    Record<string, TaskStatus>
  >({});

  React.useEffect(() => {
    setOptimisticTaskStatus({});
  }, [project.milestones]);

  async function handleCycleTaskStatus(taskId: string, current: TaskStatus) {
    const next: TaskStatus =
      current === "TODO" ? "IN_PROGRESS" : current === "IN_PROGRESS" ? "DONE" : "TODO";
    // Apply immediately (0ms visual feedback!)
    setOptimisticTaskStatus((prev) => ({ ...prev, [taskId]: next }));
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        setOptimisticTaskStatus((prev) => ({ ...prev, [taskId]: current }));
        return;
      }
      React.startTransition(() => {
        router.refresh();
      });
    } catch {
      setOptimisticTaskStatus((prev) => ({ ...prev, [taskId]: current }));
    }
  }

  const revisionPct =
    project.maxRevisions > 0
      ? Math.min(100, Math.round((project.usedRevisions / project.maxRevisions) * 100))
      : 100;

  return (
    <div className="space-y-5">
      {/* Slim Editorial Project Header — Chrome Recedes, Artwork Leads */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#71717A] transition hover:text-[#09090B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor:
                    project.usedRevisions >= project.maxRevisions
                      ? "#B45309"
                      : "var(--brand-accent)",
                }}
              />
              {project.usedRevisions}/{project.maxRevisions} revisions
            </span>
            {project.stagingUrl && (
              <a
                href={project.stagingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
              >
                Staging
                <ExternalLink className="h-3 w-3 text-[#71717A]" />
              </a>
            )}
            {canVerifyInvoices && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#52525B] transition hover:bg-[#F4F4F5] hover:text-[#09090B] cursor-pointer"
              >
                <Settings2 className="h-3 w-3" />
                Settings
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-[#09090B] sm:text-2xl">
              {project.title}
            </h1>
            <StatusBadge status={project.mode} />
            <StatusBadge status={project.status} />
          </div>
          <p className="text-xs text-[#71717A]">
            {project.client.companyName || project.client.name} · Due {formatDate(project.dueDate)}
          </p>
        </div>

        {/* Clean Linear-style Underline Navigation Tabs */}
        <div className="mt-4 flex flex-wrap gap-5 border-b border-[#E4E4E7]">
          {[
            {
              id: "deliverables" as const,
              label: "Deliverables",
              count: project.deliverables.length,
              icon: Layers,
            },
            {
              id: "milestones" as const,
              label: project.mode === "RETAINER" ? "Milestones & Hours" : "Milestones",
              count: project.milestones.length,
              icon: ListChecks,
            },
            {
              id: "invoices" as const,
              label: "Invoices",
              count: project.invoices.length,
              icon: CreditCard,
            },
            {
              id: "discussion" as const,
              label: "Discussion",
              count: project.comments.length,
              icon: MessageSquare,
            },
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
                <span>{item.label}</span>
                <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: DELIVERABLES, VISUAL ANNOTATOR & VERSION COMPARE */}
      {tab === "deliverables" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {project.deliverables.map((d) => {
                const selected = activeDeliverable?.id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeliverableId(d.id);
                      setSelectedVersionId(d.versions[0]?.id ?? "");
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                      selected
                        ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)] text-[#09090B]"
                        : "border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#09090B]"
                    }`}
                  >
                    {d.isLocked && <Lock className="h-3 w-3 text-[#047857]" />}
                    <span>{d.title}</span>
                    <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-[#52525B]">
                      V{d.currentVersion}
                    </span>
                    <StatusBadge status={d.status} />
                  </button>
                );
              })}
            </div>

            {isAgency && (
              <Button
                variant="ink"
                size="sm"
                onClick={() => {
                  setUploadTargetDeliverable(null);
                  setUploadModalOpen(true);
                }}
              >
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                New Deliverable
              </Button>
            )}
          </div>

          {!activeDeliverable || !activeVersion ? (
            <EmptyState
              icon={<Layers className="h-5 w-5" />}
              title="No deliverables uploaded yet"
              description={
                isAgency
                  ? "Upload a design mockup, staging screenshot, or Figma/Loom embed to start client review."
                  : "Your agency hasn't published any deliverables for review yet."
              }
              action={
                isAgency ? (
                  <Button
                    variant="ink"
                    onClick={() => {
                      setUploadTargetDeliverable(null);
                      setUploadModalOpen(true);
                    }}
                  >
                    <Upload className="mr-1.5 h-4 w-4" />
                    Upload First Deliverable
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-5">
              {/* Deliverable Action Toolbar */}
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-[#09090B]">
                        {activeDeliverable.title}
                      </h2>
                      <StatusBadge status={activeDeliverable.status} />
                      {activeDeliverable.isLocked && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-medium text-[#047857]">
                          <Lock className="h-3 w-3" />
                          Locked Final
                        </span>
                      )}
                    </div>
                    {activeVersion.changelog && (
                      <p className="mt-1 text-xs text-[#52525B]">
                        <span className="font-mono font-semibold text-[#09090B]">
                          V{activeVersion.versionNumber}:
                        </span>{" "}
                        {activeVersion.changelog}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Version Pills */}
                    <div className="flex items-center rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5">
                      {activeDeliverable.versions.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVersionId(v.id)}
                          className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium transition ${
                            activeVersion.id === v.id
                              ? "bg-white text-[#09090B] shadow-xs"
                              : "text-[#52525B] hover:text-[#09090B]"
                          }`}
                        >
                          V{v.versionNumber}
                        </button>
                      ))}
                    </div>

                    {/* Annotate vs Compare Toggle */}
                    {activeDeliverable.type === "FILE" &&
                      activeDeliverable.versions.length >= 2 && (
                        <div className="flex items-center rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setReviewMode("annotate")}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                              reviewMode === "annotate"
                                ? "bg-white text-[#09090B] shadow-xs"
                                : "text-[#52525B]"
                            }`}
                          >
                            <MousePointerClick className="h-3.5 w-3.5" />
                            Pins
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewMode("compare")}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                              reviewMode === "compare"
                                ? "bg-white text-[#09090B] shadow-xs"
                                : "text-[#52525B]"
                            }`}
                          >
                            <GitCompare className="h-3.5 w-3.5" />
                            Compare V{activeDeliverable.currentVersion - 1}/V
                            {activeDeliverable.currentVersion}
                          </button>
                        </div>
                      )}

                    {/* Agency Controls */}
                    {isAgency && !activeDeliverable.isLocked && (
                      <>
                        {activeDeliverable.status === "DRAFT" && (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={sendingToReview}
                            onClick={() => handleSendToReview(activeDeliverable.id)}
                          >
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            Send to Review
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setUploadTargetDeliverable({
                              id: activeDeliverable.id,
                              title: activeDeliverable.title,
                              currentVersion: activeDeliverable.currentVersion,
                              type: activeDeliverable.type,
                            });
                            setUploadModalOpen(true);
                          }}
                        >
                          <Plus className="mr-1.5 h-3.5 w-3.5" />
                          Upload V{activeDeliverable.currentVersion + 1}
                        </Button>
                      </>
                    )}

                    {/* Signature "Give the Nod / Request Revision" CTA */}
                    {!activeDeliverable.isLocked &&
                      activeDeliverable.status !== "DRAFT" && (
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => setApprovalOpen(true)}
                        >
                          <ThumbsUp className="mr-1.5 h-3.5 w-3.5" />
                          Approve / Revise
                        </Button>
                      )}
                  </div>
                </CardContent>
              </Card>

              {/* Main Visual Stage */}
              {reviewMode === "compare" && activeDeliverable.versions.length >= 2 ? (
                <VersionCompareSlider
                  versions={activeDeliverable.versions.map((v) => ({
                    id: v.id,
                    versionNumber: v.versionNumber,
                    imageUrl: v.signedUrl,
                    changelog: v.changelog,
                    createdAt: v.createdAt,
                  }))}
                />
              ) : (
                <VisualAnnotator
                  deliverableId={activeDeliverable.id}
                  versionId={activeVersion.id}
                  versionNumber={activeVersion.versionNumber}
                  type={activeDeliverable.type}
                  mediaUrl={activeVersion.signedUrl}
                  title={activeDeliverable.title}
                  mimeType={activeVersion.mimeType}
                  isLocked={activeDeliverable.isLocked}
                  canAnnotate={!activeDeliverable.isLocked}
                  annotations={activeVersion.annotations}
                />
              )}

              {/* Approval Decision History */}
              {activeDeliverable.approvals.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Sign-Off &amp; Revision History</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {activeDeliverable.approvals.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={a.decision} />
                          <span className="font-mono text-[11px] font-semibold text-[#09090B]">
                            V{a.version.versionNumber}
                          </span>
                          <span className="font-medium text-[#09090B]">{a.reviewer.name}</span>
                          {a.reason && <span className="text-[#52525B]">— {a.reason}</span>}
                        </div>
                        <span className="text-[#A1A1AA]">{formatRelativeTime(a.createdAt)}</span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MILESTONES & TASKS (+ Retainer Hours when mode === RETAINER) */}
      {tab === "milestones" && (
        <div className="space-y-5">
          {project.mode === "RETAINER" && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" style={{ color: "var(--brand-accent)" }} />
                    <CardTitle className="text-sm">Retainer Hours Tracker</CardTitle>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#09090B] tabular-nums">
                    {(project.loggedHoursTotal ?? 0).toFixed(1)} / {project.retainerHours ?? 40} hrs
                    logged
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F4F4F5]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((project.loggedHoursTotal ?? 0) / (project.retainerHours || 40)) * 100
                        )
                      )}%`,
                      backgroundColor: "var(--brand-accent)",
                    }}
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {isAgency && (
                  <form
                    onSubmit={handleLogTimeEntry}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3"
                  >
                    <Input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="200"
                      required
                      value={logHours}
                      onChange={(e) => setLogHours(e.target.value)}
                      placeholder="Hrs (e.g. 2.5)"
                      className="h-9 w-28 text-xs font-mono"
                    />
                    <Input
                      required
                      value={logDesc}
                      onChange={(e) => setLogDesc(e.target.value)}
                      placeholder="What work was delivered?"
                      className="h-9 flex-1 min-w-[200px] text-xs"
                    />
                    <Button type="submit" size="sm" variant="accent" loading={loggingTime}>
                      Log Hours
                    </Button>
                    {timeError && (
                      <p className="w-full text-xs font-medium text-[#BE123C]">{timeError}</p>
                    )}
                  </form>
                )}

                {(project.timeEntries ?? []).length === 0 ? (
                  <p className="text-xs text-[#71717A]">No retainer hours logged yet this cycle.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="divide-y divide-[#F4F4F5]">
                      {timeEntriesPager.pageItems.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#09090B]">{entry.description}</p>
                            <p className="text-[11px] text-[#71717A]">
                              {entry.user.name} · {formatDate(entry.loggedDate)}
                            </p>
                          </div>
                          <span className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 font-mono font-semibold text-[#09090B] tabular-nums">
                            {entry.hours.toFixed(1)}h
                          </span>
                        </div>
                      ))}
                    </div>
                    <Pagination
                      page={timeEntriesPager.page}
                      totalItems={timeEntriesPager.totalItems}
                      pageSize={timeEntriesPager.pageSize}
                      onPageChange={timeEntriesPager.setPage}
                      alwaysShow={false}
                      itemLabel="entries"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {isAgency && (
            <form
              onSubmit={handleAddMilestone}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white p-4"
            >
              <Input
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder="Add new milestone (e.g., Launch QA & Handover)..."
                className="flex-1 min-w-[220px]"
              />
              <Button type="submit" variant="ink" size="sm" loading={addingMilestone}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Milestone
              </Button>
            </form>
          )}

          {project.milestones.length === 0 ? (
            <EmptyState
              icon={<ListChecks className="h-5 w-5" />}
              title="No milestones defined"
              description="Break this project into clear milestones and tasks so everyone tracks progress effortlessly."
            />
          ) : (
            <div className="space-y-4">
              {project.milestones.map((ms) => {
                const doneCount = ms.tasks.filter((t) => t.status === "DONE").length;
                const pct =
                  ms.tasks.length > 0 ? Math.round((doneCount / ms.tasks.length) * 100) : 0;

                return (
                  <Card key={ms.id}>
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">{ms.title}</CardTitle>
                          <CardDescription>
                            {doneCount} of {ms.tasks.length} tasks complete · Due{" "}
                            {formatDate(ms.dueDate)}
                          </CardDescription>
                        </div>
                        <StatusBadge status={ms.status} />
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E4E4E7]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: "var(--brand-accent)",
                          }}
                        />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {ms.tasks.map((t) => {
                        const effectiveStatus = optimisticTaskStatus[t.id] ?? t.status;
                        return (
                        <div
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              disabled={!isAgency}
                              onClick={() => handleCycleTaskStatus(t.id, effectiveStatus)}
                              title={isAgency ? "Click to advance task status" : undefined}
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition cursor-pointer ${
                                effectiveStatus === "DONE"
                                  ? "border-[#047857] bg-[#ECFDF5] text-[#047857]"
                                  : effectiveStatus === "IN_PROGRESS"
                                    ? "border-[#0369A1] bg-[#F0F9FF] text-[#0369A1]"
                                    : "border-[#D4D4D8] bg-white text-transparent"
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                            <span
                              className={`text-sm ${
                                effectiveStatus === "DONE"
                                  ? "text-[#A1A1AA] line-through"
                                  : "font-medium text-[#09090B]"
                              }`}
                            >
                              {t.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {t.assignee && (
                              <span className="text-xs text-[#52525B]">{t.assignee.name}</span>
                            )}
                            <StatusBadge status={t.priority} />
                            <StatusBadge status={effectiveStatus} />
                          </div>
                        </div>
                        );
                      })}

                      {isAgency && (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <Input
                            value={taskInputs[ms.id] || ""}
                            onChange={(e) =>
                              setTaskInputs((prev) => ({ ...prev, [ms.id]: e.target.value }))
                            }
                            placeholder="Add task to this milestone..."
                            className="h-9 flex-1 min-w-[200px] text-xs"
                          />
                          <Select
                            value={taskPriorities[ms.id] || "MEDIUM"}
                            onChange={(e) =>
                              setTaskPriorities((prev) => ({
                                ...prev,
                                [ms.id]: e.target.value as TaskPriority,
                              }))
                            }
                            options={[
                              { label: "Low", value: "LOW" },
                              { label: "Medium", value: "MEDIUM" },
                              { label: "High", value: "HIGH" },
                              { label: "Urgent", value: "URGENT" },
                            ]}
                            className="h-9 w-28 text-xs"
                          />
                          {(project.agencyMembers ?? []).length > 0 && (
                            <Select
                              value={taskAssignees[ms.id] || ""}
                              onChange={(e) =>
                                setTaskAssignees((prev) => ({
                                  ...prev,
                                  [ms.id]: e.target.value,
                                }))
                              }
                              options={[
                                { label: "Unassigned", value: "" },
                                ...(project.agencyMembers ?? []).map((m) => ({
                                  label: m.name,
                                  value: m.id,
                                })),
                              ]}
                              className="h-9 w-36 text-xs"
                            />
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busyTaskId === ms.id}
                            onClick={() => handleAddTask(ms.id)}
                          >
                            Add Task
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HYBRID BILLING & INVOICES */}
      {tab === "invoices" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#09090B]">
                Project Invoices &amp; Receipts
              </h2>
              <p className="text-xs text-[#52525B]">
                Supports Global Stripe (USD) and Bangladesh local transfers (bKash, Nagad, Bank in
                BDT) with PDF receipts.
              </p>
            </div>
            {isAgency && (
              <Button variant="ink" size="sm" onClick={() => setNewInvoiceOpen(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Invoice
              </Button>
            )}
          </div>

          {project.invoices.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No invoices yet"
              description="Issue a Stripe or bKash/Nagad/Bank invoice for this project."
              action={
                isAgency ? (
                  <Button variant="ink" onClick={() => setNewInvoiceOpen(true)}>
                    <Plus className="mr-1.5 h-4 w-4" />
                    Create First Invoice
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="space-y-3">
                {invoicesPager.pageItems.map((inv) => (
                <Card key={inv.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-[#09090B]">
                          {inv.invoiceNumber}
                        </span>
                        <StatusBadge status={inv.status} />
                        <StatusBadge status={inv.paymentMethod} />
                      </div>
                      <p className="text-sm text-[#09090B]">
                        {inv.description || "Project milestone invoice"}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#52525B]">
                        <span className="font-semibold text-[#09090B]">
                          {formatCurrency(inv.amount, inv.currency)}
                        </span>
                        <span>Due {formatDate(inv.dueDate)}</span>
                        {inv.trxId && (
                          <span className="rounded bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px]">
                            TrxID: {inv.trxId}
                          </span>
                        )}
                        {inv.paidAt && (
                          <span className="text-[#047857]">
                            Paid {formatDate(inv.paidAt)}
                          </span>
                        )}
                      </div>
                      {inv.rejectionNote && (
                        <p className="mt-1 rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1 text-xs text-[#BE123C]">
                          Note from agency: {inv.rejectionNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/api/v1/invoices/${inv.id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
                      >
                        <FileDown className="h-3.5 w-3.5 text-[#52525B]" />
                        PDF {inv.status === "PAID" ? "Receipt" : "Invoice"}
                      </a>

                      {/* Client Pay / Submit BD Proof */}
                      {!isAgency &&
                        (inv.status === "SENT" || inv.status === "OVERDUE") && (
                          <Button
                            size="sm"
                            variant="accent"
                            onClick={() => setPayInvoice(inv)}
                          >
                            {inv.paymentMethod === "STRIPE"
                              ? "Pay via Stripe"
                              : "Submit Payment Proof"}
                          </Button>
                        )}

                      {/* Agency Send DRAFT Invoice */}
                      {isAgency && inv.status === "DRAFT" && (
                        <Button
                          size="sm"
                          variant="accent"
                          loading={sendingInvoiceId === inv.id}
                          onClick={() => handleSendDraftInvoice(inv.id)}
                        >
                          <Send className="mr-1.5 h-3.5 w-3.5" />
                          Send to Client
                        </Button>
                      )}

                      {/* Agency Verify BD Proof */}
                      {isAgency && inv.status === "VERIFYING" && (
                        <QuickVerifyInvoiceButton
                          invoice={{
                            id: inv.id,
                            invoiceNumber: inv.invoiceNumber,
                            amount: inv.amount,
                            currency: inv.currency,
                            paymentMethod: inv.paymentMethod,
                            trxId: inv.trxId,
                            proofSignedUrl: inv.proofSignedUrl,
                            projectTitle: project.title,
                            clientName: project.client.companyName || project.client.name,
                          }}
                          canVerify={canVerifyInvoices}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
              </div>
              <Pagination
                page={invoicesPager.page}
                totalItems={invoicesPager.totalItems}
                pageSize={invoicesPager.pageSize}
                onPageChange={invoicesPager.setPage}
                alwaysShow={false}
                itemLabel="invoices"
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 4: INTERNAL VS CLIENT DISCUSSION */}
      {tab === "discussion" && (
        <CommentThread
          projectId={project.id}
          comments={project.comments}
          viewerRole={viewerRole}
          title={
            isAgency
              ? "Project Discussion (Client-Visible & Internal Notes)"
              : "Project Discussion"
          }
        />
      )}

      {/* Modals */}
      {isAgency && (
        <>
          <DeliverableUploadModal
            open={uploadModalOpen}
            onOpenChange={setUploadModalOpen}
            projectId={project.id}
            existingDeliverable={uploadTargetDeliverable}
          />
          <NewInvoiceModal
            open={newInvoiceOpen}
            onOpenChange={setNewInvoiceOpen}
            projectId={project.id}
          />
        </>
      )}

      {activeDeliverable && activeVersion && (
        <ApprovalModal
          open={approvalOpen}
          onOpenChange={setApprovalOpen}
          deliverableId={activeDeliverable.id}
          deliverableTitle={activeDeliverable.title}
          versionId={activeVersion.id}
          versionNumber={activeVersion.versionNumber}
          usedRevisions={project.usedRevisions}
          maxRevisions={project.maxRevisions}
          isLocked={activeDeliverable.isLocked}
        />
      )}

      <InvoiceUploader
        open={Boolean(payInvoice)}
        onOpenChange={(open) => {
          if (!open) setPayInvoice(null);
        }}
        invoice={payInvoice}
        bdPaymentInstructions={project.bdPaymentInstructions}
      />

      {/* Project Settings & Revision Cap Override Modal (OWNER / ADMIN) */}
      {canVerifyInvoices && (
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Project Settings &amp; Revision Cap</DialogTitle>
              <DialogDescription>
                Update project metadata, adjust client revision limits, or change status.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveProjectSettings} className="space-y-4">
              <div>
                <Label htmlFor="edit-proj-title">Project Title</Label>
                <Input
                  id="edit-proj-title"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="edit-proj-desc">Description</Label>
                <Textarea
                  id="edit-proj-desc"
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="edit-proj-status">Status</Label>
                  <Select
                    id="edit-proj-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
                    options={[
                      { label: "Active", value: "ACTIVE" },
                      { label: "On Hold", value: "ON_HOLD" },
                      { label: "Completed", value: "COMPLETED" },
                      { label: "Archived", value: "ARCHIVED" },
                    ]}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-proj-rev">
                    Max Revisions (currently {project.usedRevisions} used)
                  </Label>
                  <Input
                    id="edit-proj-rev"
                    type="number"
                    min={0}
                    max={50}
                    value={editMaxRevisions}
                    onChange={(e) => setEditMaxRevisions(e.target.value)}
                    className="mt-1 font-mono"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="edit-proj-staging">Staging URL (Web mode)</Label>
                  <Input
                    id="edit-proj-staging"
                    value={editStagingUrl}
                    onChange={(e) => setEditStagingUrl(e.target.value)}
                    placeholder="https://staging.example.com"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-proj-hours">Retainer Hours / mo</Label>
                  <Input
                    id="edit-proj-hours"
                    type="number"
                    min={1}
                    value={editRetainerHours}
                    onChange={(e) => setEditRetainerHours(e.target.value)}
                    placeholder="40"
                    className="mt-1 font-mono"
                  />
                </div>
              </div>
              {settingsError && (
                <p className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs font-medium text-[#BE123C]">
                  {settingsError}
                </p>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSettingsOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="accent" loading={savingSettings}>
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
