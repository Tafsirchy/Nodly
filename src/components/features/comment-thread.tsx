"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { CommentVisibility, MemberRole } from "@prisma/client";
import { Globe, Lock, MessageSquare, Send } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { cn, formatRelativeTime } from "@/lib/utils";

export interface CommentAuthor {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export interface CommentItem {
  id: string;
  body: string;
  visibility: CommentVisibility;
  createdAt: string | Date;
  deliverableId?: string | null;
  author: CommentAuthor;
}

export interface CommentThreadProps {
  projectId: string;
  deliverableId?: string | null;
  comments: CommentItem[];
  viewerRole: MemberRole;
  title?: string;
  className?: string;
}

export function CommentThread({
  projectId,
  deliverableId,
  comments: initialComments,
  viewerRole,
  title = "Discussion",
  className,
}: CommentThreadProps) {
  const router = useRouter();
  const isAgency = viewerRole !== "CLIENT";

  const [comments, setComments] = React.useState<CommentItem[]>(initialComments);
  const [visibility, setVisibility] = React.useState<CommentVisibility>("CLIENT");
  const [body, setBody] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setComments(initialComments);
  }, [initialComments]);

  // Defensive client-side visibility guard (server also enforces strict RBAC)
  const visibleComments = React.useMemo(
    () => (isAgency ? comments : comments.filter((c) => c.visibility === "CLIENT")),
    [comments, isAgency]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;

    const effectiveVisibility: CommentVisibility = isAgency ? visibility : "CLIENT";

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: trimmed,
          visibility: effectiveVisibility,
          deliverableId: deliverableId ?? undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not post comment.");
      }

      const created: CommentItem | undefined = data.comment ?? data.data ?? (data.id ? data : undefined);
      if (created && created.id) {
        setComments((prev) => [...prev, created]);
      }

      setBody("");
      React.startTransition(() => {
        router.refresh();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send comment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white",
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#71717A]" aria-hidden="true" />
          <h3 className="text-sm font-semibold tracking-[-0.01em] text-[#09090B]">
            {title}
          </h3>
          <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
            {visibleComments.length}
          </span>
        </div>

        {isAgency && (
          <span className="text-[11px] text-[#71717A]">
            Internal notes are strictly hidden from clients
          </span>
        )}
      </div>

      {/* Messages Feed */}
      <div className="max-h-[420px] space-y-3 overflow-y-auto bg-[#FAFAFA]/60 p-5">
        {visibleComments.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-[#09090B]">No comments yet</p>
            <p className="mt-1 text-xs text-[#71717A]">
              {isAgency
                ? "Start a client update or leave a private internal note for your team."
                : "Share a message or question with your studio team below."}
            </p>
          </div>
        ) : (
          visibleComments.map((comment) => {
            const isInternal = comment.visibility === "INTERNAL";
            return (
              <div
                key={comment.id}
                className={cn(
                  "rounded-xl border p-4 transition-colors",
                  isInternal
                    ? "border-[#D4D4D8] bg-[#F4F4F5]"
                    : "border-[#E4E4E7] bg-white"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar
                      name={comment.author.name}
                      src={comment.author.avatarUrl}
                      size="xs"
                      tone={isInternal ? "ink" : "neutral"}
                    />
                    <span className="truncate text-xs font-semibold text-[#09090B]">
                      {comment.author.name}
                    </span>
                    {isInternal && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#D4D4D8] bg-white px-2 py-0.5 text-[10px] font-medium text-[#3F3F46]">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        Internal Team Only
                      </span>
                    )}
                    {isAgency && !isInternal && (
                      <StatusBadge
                        status="CLIENT"
                        label="Client Visible"
                        className="px-2 py-0 text-[10px]"
                      />
                    )}
                  </div>
                  <time className="text-[11px] text-[#A1A1AA]">
                    {formatRelativeTime(comment.createdAt)}
                  </time>
                </div>

                <p className="mt-2.5 whitespace-pre-wrap text-sm text-[#27272A] leading-relaxed">
                  {comment.body}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className={cn(
          "border-t border-[#E4E4E7] p-4 transition-colors",
          isAgency && visibility === "INTERNAL" ? "bg-[#F4F4F5]/70" : "bg-white"
        )}
      >
        {isAgency && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div
              role="radiogroup"
              aria-label="Comment visibility"
              className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5"
            >
              <button
                type="button"
                role="radio"
                aria-checked={visibility === "CLIENT"}
                onClick={() => setVisibility("CLIENT")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  visibility === "CLIENT"
                    ? "bg-white text-[#09090B] shadow-2xs"
                    : "text-[#52525B] hover:text-[#09090B]"
                )}
              >
                <Globe className="h-3.5 w-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
                Client-Visible
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={visibility === "INTERNAL"}
                onClick={() => setVisibility("INTERNAL")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  visibility === "INTERNAL"
                    ? "bg-[#18181B] text-white shadow-2xs"
                    : "text-[#52525B] hover:text-[#09090B]"
                )}
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Internal Team Only
              </button>
            </div>

            {visibility === "INTERNAL" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Only agency members will see this note
              </span>
            )}
          </div>
        )}

        <Textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            isAgency && visibility === "INTERNAL"
              ? "Write a private note for your studio team..."
              : "Write a message..."
          }
          className="bg-white"
        />

        {error && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3 py-1.5 text-xs text-[#BE123C]"
          >
            {error}
          </p>
        )}

        <div className="mt-3 flex items-center justify-end">
          <Button
            type="submit"
            variant={isAgency && visibility === "INTERNAL" ? "ink" : "accent"}
            size="sm"
            loading={submitting}
            disabled={!body.trim()}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {isAgency && visibility === "INTERNAL" ? "Post Internal Note" : "Send Message"}
          </Button>
        </div>
      </form>
    </section>
  );
}
