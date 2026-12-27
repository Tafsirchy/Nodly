"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { DeliverableStatus, DeliverableType } from "@prisma/client";
import { FileUp, Link2, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { validateEmbedUrl } from "@/lib/security";
import { cn, formatBytes } from "@/lib/utils";

export interface ExistingDeliverableRef {
  id: string;
  title: string;
  currentVersion: number;
  type: DeliverableType;
}

export interface DeliverableUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  existingDeliverable?: ExistingDeliverableRef | null;
  onSuccess?: () => void;
}

export function DeliverableUploadModal({
  open,
  onOpenChange,
  projectId,
  existingDeliverable = null,
  onSuccess,
}: DeliverableUploadModalProps) {
  const router = useRouter();
  const isNewVersion = Boolean(existingDeliverable);

  const [sourceType, setSourceType] = React.useState<DeliverableType>("FILE");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [changelog, setChangelog] = React.useState("");
  const [status, setStatus] = React.useState<DeliverableStatus>("IN_REVIEW");
  const [embedUrl, setEmbedUrl] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [progressLabel, setProgressLabel] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setSourceType(existingDeliverable?.type ?? "FILE");
      setTitle(existingDeliverable?.title ?? "");
      setDescription("");
      setChangelog(existingDeliverable ? "" : "Initial version");
      setStatus("IN_REVIEW");
      setEmbedUrl("");
      setFile(null);
      setProgressLabel(null);
      setError(null);
    }
  }, [open, existingDeliverable]);

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      if (!title.trim()) {
        setTitle(dropped.name.replace(/\.[^/.]+$/, ""));
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isNewVersion && !title.trim()) {
      setError("Please enter a deliverable title.");
      return;
    }

    let fileKey = "";
    let fileName: string | undefined;
    let fileSize: number | undefined;
    let mimeType: string | undefined;

    if (sourceType === "EMBED_LINK") {
      const check = validateEmbedUrl(embedUrl);
      if (!check.valid || !check.normalizedUrl) {
        setError(check.error || "Please enter a valid HTTPS embed URL.");
        return;
      }
      fileKey = check.normalizedUrl;
      fileName = title.trim() || existingDeliverable?.title || "External Embed";
      mimeType = "text/uri-list";
    } else if (!file) {
      setError("Please select a file to upload.");
      return;
    }

    setSubmitting(true);
    try {
      if (sourceType === "FILE" && file) {
        setProgressLabel("Requesting presigned upload URL...");
        const presignRes = await fetch("/api/v1/storage/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            contentType: file.type || "application/octet-stream",
            fileSize: file.size,
            folder: "deliverables",
          }),
        });

        const presignData = (await presignRes.json().catch(() => ({}))) as {
          uploadUrl?: string;
          fileKey?: string;
          error?: string;
        };

        if (!presignRes.ok || !presignData.uploadUrl || !presignData.fileKey) {
          throw new Error(presignData.error || "Could not prepare upload.");
        }

        setProgressLabel("Uploading artwork to secure storage...");
        const uploadRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": file.type || "application/octet-stream",
          },
          body: file,
        });

        if (!uploadRes.ok) {
          throw new Error("File upload failed. Please try again.");
        }

        fileKey = presignData.fileKey;
        fileName = file.name;
        fileSize = file.size;
        mimeType = file.type || "application/octet-stream";
      }

      setProgressLabel(isNewVersion ? "Publishing new version..." : "Creating deliverable...");
      const res = await fetch(`/api/v1/projects/${projectId}/deliverables`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliverableId: existingDeliverable?.id ?? undefined,
          title: (title.trim() || existingDeliverable?.title || "Untitled Deliverable"),
          description: description.trim() || undefined,
          type: sourceType,
          fileKey,
          fileName,
          fileSize,
          mimeType,
          changelog: changelog.trim() || undefined,
          status: isNewVersion ? "IN_REVIEW" : status,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not save deliverable.");
      }

      setProgressLabel(null);
      onOpenChange(false);
      onSuccess?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setProgressLabel(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {isNewVersion && existingDeliverable ? (
              <Badge variant="accent" className="font-mono">
                V{existingDeliverable.currentVersion + 1}
              </Badge>
            ) : (
              <Badge variant="default">New Deliverable</Badge>
            )}
          </div>
          <DialogTitle className="mt-1">
            {isNewVersion && existingDeliverable
              ? `Upload V${existingDeliverable.currentVersion + 1} — ${existingDeliverable.title}`
              : "Add Deliverable to Project"}
          </DialogTitle>
          <DialogDescription>
            {isNewVersion
              ? "Publish a new revision version. Previous versions remain preserved for side-by-side comparison."
              : "Upload high-resolution artwork for visual pinning, or embed a live Figma, Loom, or staging link."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Source Type Segmented Switcher */}
          {!isNewVersion && (
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1">
              <button
                type="button"
                onClick={() => {
                  setSourceType("FILE");
                  setError(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer",
                  sourceType === "FILE"
                    ? "bg-white text-[#09090B] shadow-2xs"
                    : "text-[#52525B] hover:text-[#09090B]"
                )}
              >
                <FileUp className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceType("EMBED_LINK");
                  setError(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-md py-2 text-xs font-medium transition-colors cursor-pointer",
                  sourceType === "EMBED_LINK"
                    ? "bg-white text-[#09090B] shadow-2xs"
                    : "text-[#52525B] hover:text-[#09090B]"
                )}
              >
                <Link2 className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                External Embed URL
              </button>
            </div>
          )}

          {!isNewVersion && (
            <div className="space-y-1.5">
              <Label htmlFor="nodly-deliv-title">
                Deliverable Title <span className="text-[#BE123C]">*</span>
              </Label>
              <Input
                id="nodly-deliv-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Homepage Hero Exploration"
              />
            </div>
          )}

          {/* FILE UPLOAD DROPZONE OR EMBED INPUT */}
          {sourceType === "FILE" ? (
            <div className="space-y-1.5">
              <Label htmlFor="nodly-deliv-file">
                Artwork / File <span className="text-[#BE123C]">*</span>
              </Label>
              <input
                ref={fileInputRef}
                id="nodly-deliv-file"
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                onChange={(e) => {
                  const chosen = e.target.files?.[0] ?? null;
                  setFile(chosen);
                  if (chosen && !isNewVersion && !title.trim()) {
                    setTitle(chosen.name.replace(/\.[^/.]+$/, ""));
                  }
                }}
              />

              {file ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#09090B]">{file.name}</p>
                    <p className="text-[11px] text-[#71717A]">
                      {formatBytes(file.size)} • {file.type || "File"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="rounded p-1 text-[#71717A] hover:bg-[#E4E4E7] hover:text-[#18181B] cursor-pointer"
                    aria-label="Remove selected file"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors cursor-pointer",
                    dragOver
                      ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/60"
                      : "border-[#D4D4D8] bg-[#FAFAFA] hover:border-[var(--brand-accent)]"
                  )}
                >
                  <Upload className="mb-2 h-5 w-5 text-[#71717A]" aria-hidden="true" />
                  <p className="text-xs font-medium text-[#09090B]">
                    Drop image or PDF here, or click to browse
                  </p>
                  <p className="mt-1 text-[11px] text-[#71717A]">
                    PNG, JPG, WebP, SVG, or PDF up to 25 MB
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="nodly-deliv-embed">
                Embed URL (HTTPS) <span className="text-[#BE123C]">*</span>
              </Label>
              <Input
                id="nodly-deliv-embed"
                type="url"
                required
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                placeholder="https://www.figma.com/file/... or https://www.loom.com/share/..."
              />
              <p className="text-[11px] text-[#71717A]">
                Supported: Figma, Loom, Google Drive, Vercel, Framer, Miro, Notion, YouTube, Vimeo.
              </p>
            </div>
          )}

          {/* Changelog & Status */}
          <div className="space-y-1.5">
            <Label htmlFor="nodly-deliv-changelog">
              {isNewVersion ? "Version Changelog" : "Version Notes"}
            </Label>
            <Input
              id="nodly-deliv-changelog"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder={
                isNewVersion
                  ? "e.g., Adjusted hero typography scale and emerald CTA contrast"
                  : "e.g., First concept draft ready for client feedback"
              }
            />
          </div>

          {!isNewVersion && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="nodly-deliv-status">Initial Status</Label>
                <Select
                  id="nodly-deliv-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as DeliverableStatus)}
                >
                  <option value="IN_REVIEW">In Review (Notify Client)</option>
                  <option value="DRAFT">Draft (Agency Only)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nodly-deliv-desc">Summary (optional)</Label>
                <Input
                  id="nodly-deliv-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short context for reviewers"
                />
              </div>
            </div>
          )}

          {progressLabel && (
            <p className="text-xs font-medium text-[var(--brand-accent)]">{progressLabel}</p>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]"
            >
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="ink" loading={submitting}>
              {isNewVersion && existingDeliverable
                ? `Publish V${existingDeliverable.currentVersion + 1}`
                : "Publish Deliverable"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
