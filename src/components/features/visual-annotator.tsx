"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { DeliverableType } from "@prisma/client";
import {
  Check,
  CheckCircle2,
  Crosshair,
  Download,
  ExternalLink,
  FileText,
  Lock,
  MessageSquarePlus,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toEmbedIframeSrc } from "@/lib/security";
import { cn, formatRelativeTime } from "@/lib/utils";

export interface AnnotationAuthor {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export interface AnnotationItem {
  id: string;
  versionId: string;
  xPercent: number;
  yPercent: number;
  content: string;
  isResolved: boolean;
  createdAt: string | Date;
  author: AnnotationAuthor;
}

export interface VisualAnnotatorProps {
  deliverableId: string;
  versionId: string;
  versionNumber: number;
  type: DeliverableType;
  mediaUrl: string;
  title: string;
  mimeType?: string | null;
  isLocked?: boolean;
  canAnnotate?: boolean;
  annotations: AnnotationItem[];
  onAnnotationChange?: () => void;
  className?: string;
}

interface DraftPin {
  xPercent: number;
  yPercent: number;
}

export function VisualAnnotator({
  deliverableId,
  versionId,
  versionNumber,
  type,
  mediaUrl,
  title,
  mimeType,
  isLocked = false,
  canAnnotate = true,
  annotations: initialAnnotations,
  onAnnotationChange,
  className,
}: VisualAnnotatorProps) {
  const router = useRouter();
  const [annotations, setAnnotations] = React.useState<AnnotationItem[]>(initialAnnotations);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<"all" | "open" | "resolved">("all");
  const [draftPin, setDraftPin] = React.useState<DraftPin | null>(null);
  const [draftContent, setDraftContent] = React.useState("");
  const [embedNote, setEmbedNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [mediaLoaded, setMediaLoaded] = React.useState(false);

  const canvasRef = React.useRef<HTMLDivElement | null>(null);
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const cardRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  React.useEffect(() => {
    setAnnotations(initialAnnotations);
    setDraftPin(null);
    setDraftContent("");
    setSelectedId(null);
  }, [initialAnnotations, versionId]);

  React.useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setMediaLoaded(true);
    } else {
      setMediaLoaded(false);
    }
  }, [mediaUrl]);

  const isImageFile =
    type === "FILE" &&
    (!mimeType || mimeType.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/i.test(mediaUrl));

  const interactivePinEnabled = isImageFile && !isLocked && canAnnotate;

  const numberedAnnotations = React.useMemo(
    () =>
      annotations.map((ann, idx) => ({
        ...ann,
        pinNumber: idx + 1,
      })),
    [annotations]
  );

  const filteredAnnotations = React.useMemo(() => {
    if (filter === "open") return numberedAnnotations.filter((a) => !a.isResolved);
    if (filter === "resolved") return numberedAnnotations.filter((a) => a.isResolved);
    return numberedAnnotations;
  }, [numberedAnnotations, filter]);

  const openCount = React.useMemo(
    () => annotations.filter((a) => !a.isResolved).length,
    [annotations]
  );

  function handleCanvasClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!interactivePinEnabled || !canvasRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-pin-element='true']")) return;

    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    const xPercent = Math.round(Math.min(100, Math.max(0, rawX)) * 100) / 100;
    const yPercent = Math.round(Math.min(100, Math.max(0, rawY)) * 100) / 100;

    setError(null);
    setSelectedId(null);
    setDraftPin({ xPercent, yPercent });
    setDraftContent("");
  }

  function handleSelectPin(id: string) {
    setDraftPin(null);
    setSelectedId(id);
    const cardEl = cardRefs.current[id];
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  async function submitAnnotation(xPercent: number, yPercent: number, content: string) {
    const trimmed = content.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/deliverables/${deliverableId}/annotations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId,
          xPercent,
          yPercent,
          content: trimmed,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to save annotation.");
      }

      const created: AnnotationItem | undefined = data.annotation ?? data.data ?? (data.id ? data : undefined);
      if (created && created.id) {
        setAnnotations((prev) => [...prev, created]);
        setSelectedId(created.id);
      }

      setDraftPin(null);
      setDraftContent("");
      setEmbedNote("");
      onAnnotationChange?.();
      React.startTransition(() => {
        router.refresh();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post annotation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleResolve(ann: AnnotationItem) {
    setResolvingId(ann.id);
    setError(null);
    try {
      const res = await fetch(`/api/v1/annotations/${ann.id}/resolve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isResolved: !ann.isResolved }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not update annotation status.");
      }

      setAnnotations((prev) =>
        prev.map((item) =>
          item.id === ann.id ? { ...item, isResolved: !item.isResolved } : item
        )
      );
      onAnnotationChange?.();
      React.startTransition(() => {
        router.refresh();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle resolved state.");
    } finally {
      setResolvingId(null);
    }
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-5 lg:grid-cols-12 items-start",
        className
      )}
    >
      {/* Left Gallery Mat Canvas */}
      <div className="lg:col-span-8 flex flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white">
        {/* Canvas Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Badge variant="ink" className="font-mono text-[11px]">
              V{versionNumber}
            </Badge>
            <span className="truncate text-xs font-medium text-[#09090B]">{title}</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#52525B]">
            {isLocked ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-medium text-[#047857]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Approved &amp; Locked
              </span>
            ) : interactivePinEnabled ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-[#52525B]">
                <Crosshair className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                Click anywhere on artwork to drop a pin
              </span>
            ) : null}

            {type === "EMBED_LINK" ? (
              <Button variant="outline" size="sm" asChild className="h-7 gap-1.5 text-xs">
                <a href={mediaUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  Open external link
                </a>
              </Button>
            ) : (
              <Button variant="outline" size="sm" asChild className="h-7 gap-1.5 text-xs">
                <a href={mediaUrl} download target="_blank" rel="noopener noreferrer">
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Download {isLocked ? "Final" : `V${versionNumber}`}
                </a>
              </Button>
            )}
          </div>
        </div>

        {/* Gallery Mat Area */}
        {type === "EMBED_LINK" ? (
          <div className="bg-[#F4F4F5] p-3 sm:p-4">
            <div className="relative overflow-hidden rounded-lg border border-[#E4E4E7] bg-white">
              {!mediaLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#FAFAFA] p-6">
                  <Skeleton className="h-8 w-44 rounded-lg" />
                  <Skeleton className="h-3 w-64" />
                  <Skeleton className="mt-2 h-64 w-full max-w-lg rounded-xl" />
                </div>
              )}
              <iframe
                src={toEmbedIframeSrc(mediaUrl)}
                title={title}
                sandbox="allow-scripts allow-same-origin allow-popups"
                className={cn(
                  "h-[520px] w-full bg-white transition-opacity duration-300",
                  mediaLoaded ? "opacity-100" : "opacity-0"
                )}
                loading="lazy"
                onLoad={() => setMediaLoaded(true)}
              />
            </div>
          </div>
        ) : isImageFile ? (
          <div className="flex items-center justify-center bg-[#F4F4F5]/80 p-4 sm:p-8 min-h-[380px]">
            <div
              ref={canvasRef}
              onClick={handleCanvasClick}
              role={interactivePinEnabled ? "button" : undefined}
              tabIndex={interactivePinEnabled ? 0 : undefined}
              aria-label={
                interactivePinEnabled
                  ? `Annotation canvas for ${title}. Click to drop a comment pin.`
                  : title
              }
              className={cn(
                "relative inline-block max-w-full select-none rounded-lg border border-[#E4E4E7] bg-white shadow-[0_4px_24px_rgba(9,9,11,0.06)]",
                interactivePinEnabled ? "cursor-crosshair" : "cursor-default",
                !mediaLoaded && "min-h-[320px] min-w-[320px] sm:min-w-[520px]"
              )}
            >
              {!mediaLoaded && (
                <Skeleton className="absolute inset-0 z-0 rounded-lg" />
              )}
              <img
                ref={imgRef}
                src={mediaUrl}
                alt={title}
                draggable={false}
                decoding="async"
                onLoad={() => setMediaLoaded(true)}
                onError={() => setMediaLoaded(true)}
                className={cn(
                  "block max-h-[68vh] w-auto max-w-full rounded-lg object-contain transition-opacity duration-300",
                  mediaLoaded ? "opacity-100" : "opacity-0"
                )}
              />

              {/* Existing Numbered Pins */}
              {numberedAnnotations.map((ann) => {
                const isSelected = selectedId === ann.id;
                const hiddenByFilter =
                  (filter === "open" && ann.isResolved) ||
                  (filter === "resolved" && !ann.isResolved);

                if (hiddenByFilter) return null;

                return (
                  <button
                    key={ann.id}
                    type="button"
                    data-pin-element="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectPin(ann.id);
                    }}
                    style={{
                      left: `${ann.xPercent}%`,
                      top: `${ann.yPercent}%`,
                    }}
                    title={`#${ann.pinNumber} — ${ann.author.name}: ${ann.content}`}
                    aria-label={`Pin ${ann.pinNumber} by ${ann.author.name}`}
                    className={cn(
                      "absolute z-10 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer ring-2 ring-white shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--brand-accent)]/40",
                      ann.isResolved
                        ? "bg-[#ECFDF5] text-[#047857] border border-[#047857]/40 opacity-85 hover:opacity-100"
                        : isSelected
                        ? "scale-115 bg-[#18181B] text-white ring-4 ring-[var(--brand-accent)]/35 z-20"
                        : "bg-[var(--brand-accent)] text-white hover:scale-110"
                    )}
                  >
                    {ann.isResolved ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    ) : (
                      ann.pinNumber
                    )}
                  </button>
                );
              })}

              {/* Live Draft Pin & Popover */}
              {draftPin && (
                <div
                  data-pin-element="true"
                  style={{
                    left: `${draftPin.xPercent}%`,
                    top: `${draftPin.yPercent}%`,
                  }}
                  className="absolute z-30"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Pin Dot */}
                  <div className="-translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[#18181B] text-white ring-4 ring-[var(--brand-accent)]/35 shadow-lg">
                    <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  </div>

                  {/* Smart-Positioned Popover */}
                  <div
                    className={cn(
                      "absolute w-72 rounded-xl border border-[#E4E4E7] bg-white p-3.5 shadow-[0_12px_36px_rgba(9,9,11,0.16)]",
                      draftPin.xPercent > 62 ? "right-4" : "left-4",
                      draftPin.yPercent > 62 ? "bottom-4" : "top-4"
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#71717A]">
                        x: {draftPin.xPercent.toFixed(1)}% · y: {draftPin.yPercent.toFixed(1)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setDraftPin(null)}
                        className="rounded p-0.5 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] cursor-pointer"
                        aria-label="Cancel pin"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Textarea
                      autoFocus
                      rows={3}
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      placeholder="Leave precise feedback on this spot..."
                      className="min-h-[72px] text-xs"
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          void submitAnnotation(draftPin.xPercent, draftPin.yPercent, draftContent);
                        }
                      }}
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-[#A1A1AA]">Ctrl+Enter to post</span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDraftPin(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="accent"
                          size="sm"
                          loading={submitting}
                          disabled={!draftContent.trim()}
                          onClick={() =>
                            submitAnnotation(draftPin.xPercent, draftPin.yPercent, draftContent)
                          }
                        >
                          <Send className="h-3 w-3" aria-hidden="true" />
                          Post Pin
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center bg-[#FAFAFA] p-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E4E4E7] bg-white text-[#52525B]">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-[#09090B]">{title}</p>
            <p className="mt-1 text-xs text-[#71717A]">
              Preview is available by opening this file directly.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-4">
              <a href={mediaUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Open File
              </a>
            </Button>
          </div>
        )}
      </div>

      {/* Right Annotations Sidebar */}
      <aside className="lg:col-span-4 flex flex-col rounded-xl border border-[#E4E4E7] bg-white overflow-hidden">
        <div className="border-b border-[#E4E4E7] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold tracking-[-0.01em] text-[#09090B]">
                Annotations
              </h3>
              <Badge variant="default" className="font-mono text-[11px]">
                {openCount} open
              </Badge>
            </div>

            <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5 text-[11px]">
              {(["all", "open", "resolved"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-medium capitalize transition-colors cursor-pointer",
                    filter === tab
                      ? "bg-white text-[#09090B] shadow-2xs"
                      : "text-[#71717A] hover:text-[#18181B]"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-2 rounded-md border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-xs text-[#BE123C]">
              {error}
            </p>
          )}
        </div>

        {/* Annotation List */}
        <div className="max-h-[520px] overflow-y-auto divide-y divide-[#E4E4E7]">
          {filteredAnnotations.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <MessageSquarePlus className="mx-auto mb-2.5 h-6 w-6 text-[#A1A1AA]" />
              <p className="text-xs font-medium text-[#09090B]">
                {annotations.length === 0
                  ? "No visual pins on this version yet"
                  : `No ${filter} annotations`}
              </p>
              <p className="mt-1 text-xs text-[#71717A] leading-relaxed">
                {interactivePinEnabled
                  ? "Click directly on the design canvas to drop a numbered feedback pin."
                  : isLocked
                  ? "This version is approved and locked."
                  : "Annotations added to this version will appear here."}
              </p>
            </div>
          ) : (
            filteredAnnotations.map((ann) => {
              const isSelected = selectedId === ann.id;
              return (
                <div
                  key={ann.id}
                  ref={(el) => {
                    cardRefs.current[ann.id] = el;
                  }}
                  onClick={() => setSelectedId(ann.id)}
                  className={cn(
                    "p-4 transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[var(--brand-accent-soft)]/70"
                      : "hover:bg-[#FAFAFA]"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                          ann.isResolved
                            ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
                            : isSelected
                            ? "bg-[#18181B] text-white"
                            : "bg-[var(--brand-accent)] text-white"
                        )}
                      >
                        {ann.pinNumber}
                      </span>
                      <Avatar
                        name={ann.author.name}
                        src={ann.author.avatarUrl}
                        size="xs"
                      />
                      <span className="truncate text-xs font-semibold text-[#09090B]">
                        {ann.author.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#A1A1AA]">
                      {formatRelativeTime(ann.createdAt)}
                    </span>
                  </div>

                  <p
                    className={cn(
                      "mt-2 text-xs leading-relaxed",
                      ann.isResolved
                        ? "text-[#71717A] line-through decoration-[#D4D4D8]"
                        : "text-[#27272A]"
                    )}
                  >
                    {ann.content}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded border border-[#E4E4E7] bg-[#FAFAFA] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A]">
                      {ann.xPercent.toFixed(1)}%, {ann.yPercent.toFixed(1)}%
                    </span>

                    <Button
                      type="button"
                      variant={ann.isResolved ? "ghost" : "outline"}
                      size="sm"
                      loading={resolvingId === ann.id}
                      disabled={isLocked}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleToggleResolve(ann);
                      }}
                      className="h-7 px-2 text-[11px]"
                    >
                      {ann.isResolved ? (
                        <>
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Reopen
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3 text-[#047857]" aria-hidden="true" />
                          Resolve
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Fallback note composer for EMBED_LINK or non-image files */}
        {!isImageFile && !isLocked && canAnnotate && (
          <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
            <Textarea
              rows={2}
              value={embedNote}
              onChange={(e) => setEmbedNote(e.target.value)}
              placeholder="Add review feedback for this embed..."
              className="min-h-[64px] bg-white text-xs"
            />
            <div className="mt-2 flex justify-end">
              <Button
                type="button"
                variant="accent"
                size="sm"
                loading={submitting}
                disabled={!embedNote.trim()}
                onClick={() => submitAnnotation(50, 50, embedNote)}
              >
                <Send className="h-3 w-3" aria-hidden="true" />
                Add Feedback
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
