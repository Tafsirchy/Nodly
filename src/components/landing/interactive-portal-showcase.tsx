import {
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  FolderKanban,
  Layers,
  ListChecks,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";

const SNAPSHOT_PINS = [
  {
    num: 1,
    left: "80.2%",
    top: "6.1%",
    author: "Elena Rostova",
    initials: "ER",
    time: "2h ago",
    body: "Primary Export Board Deck CTA contrast looks sharp — approved for RC2.",
    selected: true,
  },
  {
    num: 2,
    left: "61.7%",
    top: "59.2%",
    author: "Elena Rostova",
    initials: "ER",
    time: "1h ago",
    body: "Keep the ARR forecast line at 3px stroke so it prints cleanly in PDF exports.",
    selected: false,
  },
];

/**
 * Calm, zero-JS static visual snapshot of Nodly's real Client Portal (`/portal/projects/[id]`).
 * Follows Linear & Stripe landing discipline: show authentic product craft without toy controls.
 */
export function InteractivePortalShowcase() {
  return (
    <figure
      id="preview"
      aria-label="Preview of Nodly white-labeled Client Portal showing visual annotations on a V2 deliverable"
      className="mt-10 overflow-hidden rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] shadow-[0_16px_48px_rgba(9,9,11,0.06)]"
    >
      {/* 1. Authentic PortalShell Header (1:1 visual match to src/components/layout/portal-shell.tsx) */}
      <div className="flex h-12 items-center justify-between gap-4 border-b border-[#E4E4E7] bg-white px-4 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-[11px] font-semibold text-white"
          >
            SK
          </span>
          <span className="truncate text-sm font-semibold tracking-[-0.015em] text-[#09090B]">
            Studio Kotha
          </span>
          <span className="hidden rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-medium text-[#0F766E] sm:inline-flex">
            Client Portal
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs" aria-hidden="true">
          <span className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#52525B] sm:inline-flex">
            <Bell className="h-3.5 w-3.5" />
          </span>
          <span className="hidden items-center gap-1.5 rounded-lg bg-[#F4F4F5] px-2.5 py-1 text-[11px] font-medium text-[#09090B] md:inline-flex">
            <FolderKanban className="h-3 w-3 text-[#0F766E]" />
            My Projects
          </span>
          <span className="hidden h-4 w-px bg-[#E4E4E7] sm:block" />
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E4E7] bg-[#F4F4F5] text-[10px] font-semibold text-[#09090B]">
              ER
            </span>
            <div className="hidden text-left leading-tight sm:block">
              <p className="text-[11px] font-medium text-[#09090B]">Elena Rostova</p>
              <p className="text-[10px] text-[#71717A]">elena@northstar.io</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Authentic ProjectWorkspaceView Body */}
      <div className="space-y-4 p-4 sm:p-6">
        {/* Slim Project Title + Revision Cap Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <p className="text-base font-semibold tracking-[-0.02em] text-[#09090B] sm:text-lg">
              Northstar SaaS Dashboard — UI Redesign
            </p>
            <span className="rounded-full border border-[#E4E4E7] bg-white px-2 py-0.5 text-[10px] font-medium text-[#52525B]">
              WEB
            </span>
            <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-medium text-[#047857]">
              ACTIVE
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" aria-hidden="true" />
            1/3 revisions
          </span>
        </div>

        {/* Static Underline Workspace Tabs (Matches real ProjectWorkspaceView) */}
        <div
          className="flex flex-wrap gap-5 border-b border-[#E4E4E7] text-xs font-medium"
          aria-hidden="true"
        >
          <span className="inline-flex items-center gap-1.5 border-b-2 border-[#18181B] pb-2.5 text-[#09090B]">
            <Layers className="h-3.5 w-3.5" />
            Deliverables
            <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              2
            </span>
          </span>
          <span className="hidden items-center gap-1.5 pb-2.5 text-[#71717A] sm:inline-flex">
            <ListChecks className="h-3.5 w-3.5" />
            Milestones
            <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              3
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 pb-2.5 text-[#71717A]">
            <CreditCard className="h-3.5 w-3.5" />
            Invoices
            <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              2
            </span>
          </span>
          <span className="hidden items-center gap-1.5 pb-2.5 text-[#71717A] md:inline-flex">
            <MessageSquare className="h-3.5 w-3.5" />
            Discussion
            <span className="rounded-full bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] text-[#52525B] tabular-nums">
              4
            </span>
          </span>
        </div>

        {/* 3. Authentic VisualAnnotator 8/4 Split */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Gallery Mat Canvas */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  V2
                </span>
                <span className="truncate text-xs font-medium text-[#09090B]">
                  Revenue Operations UI — RC2
                </span>
              </div>

              <div className="flex items-center gap-2" aria-hidden="true">
                <span className="rounded-full border border-[#BAE6FD] bg-[#F0F9FF] px-2 py-0.5 text-[10px] font-medium text-[#0369A1]">
                  In Review
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#0F766E] px-2.5 py-1 text-[11px] font-medium text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  Give the Nod
                </span>
              </div>
            </div>

            <div className="bg-[#F4F4F5]/80 p-3 sm:p-5">
              <div className="relative overflow-hidden rounded-lg border border-[#E4E4E7] bg-white shadow-[0_4px_20px_rgba(9,9,11,0.05)]">
                <img
                  src="/demo-assets/northstar-dashboard-v2.svg"
                  alt="Northstar SaaS dashboard V2 deliverable under visual review inside Nodly Client Portal"
                  className="block h-auto w-full select-none"
                  draggable={false}
                />

                {SNAPSHOT_PINS.map((pin) => (
                  <span
                    key={pin.num}
                    aria-hidden="true"
                    style={{ left: pin.left, top: pin.top }}
                    className={
                      pin.selected
                        ? "absolute z-20 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#18181B] font-mono text-xs font-semibold text-white ring-4 ring-[#0F766E]/25 shadow-md"
                        : "absolute z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#0F766E] font-mono text-xs font-semibold text-white ring-2 ring-white shadow-md"
                    }
                  >
                    {pin.num}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right Annotations Sidebar (Exact visual mirror of VisualAnnotator) */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-[#E4E4E7] bg-white lg:col-span-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-[-0.01em] text-[#09090B]">
                  Annotations
                </span>
                <span className="rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-[11px] text-[#52525B] tabular-nums">
                  2 open
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#71717A]">V2</span>
            </div>

            <div className="flex-1 divide-y divide-[#E4E4E7]">
              {SNAPSHOT_PINS.map((pin) => (
                <div
                  key={pin.num}
                  className={pin.selected ? "bg-[#F0FDFA]/70 p-4" : "p-4"}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={
                          pin.selected
                            ? "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#18181B] font-mono text-[11px] font-semibold text-white"
                            : "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F766E] font-mono text-[11px] font-semibold text-white"
                        }
                      >
                        {pin.num}
                      </span>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[9px] font-semibold text-[#52525B]">
                        {pin.initials}
                      </span>
                      <span className="truncate text-xs font-medium text-[#09090B]">
                        {pin.author}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10px] text-[#71717A]">{pin.time}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#52525B]">{pin.body}</p>
                </div>
              ))}
            </div>

            {/* Single Calm Deep-Link to Live Sandbox */}
            <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] transition hover:text-[#115E59]"
              >
                Try visual pinning live in Sandbox
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Authentic PortalShell Footer */}
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] bg-white px-4 py-2.5 text-[11px] text-[#71717A] sm:px-6">
        <span>Studio Kotha · Dedicated Client Portal</span>
        <span className="inline-flex items-center gap-1.5">
          <span>Powered by</span>
          <img src="/assets/favicon-web.png" alt="" className="h-3.5 w-3.5 rounded-sm" />
          <span className="font-semibold text-[#09090B]">Nodly</span>
        </span>
      </figcaption>
    </figure>
  );
}
