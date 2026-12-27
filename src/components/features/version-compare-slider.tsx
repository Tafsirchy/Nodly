"use client";

import * as React from "react";
import { Columns2, MoveHorizontal, SlidersHorizontal } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";
import { cn, formatDate } from "@/lib/utils";

export interface CompareVersionItem {
  id: string;
  versionNumber: number;
  imageUrl: string;
  label?: string;
  changelog?: string | null;
  createdAt?: string | Date;
}

export interface VersionCompareSliderProps {
  versions: CompareVersionItem[];
  initialLeftVersionId?: string;
  initialRightVersionId?: string;
  className?: string;
}

export function VersionCompareSlider({
  versions,
  initialLeftVersionId,
  initialRightVersionId,
  className,
}: VersionCompareSliderProps) {
  const sorted = React.useMemo(
    () => [...versions].sort((a, b) => a.versionNumber - b.versionNumber),
    [versions]
  );

  const defaultRight = sorted[sorted.length - 1];
  const defaultLeft = sorted.length >= 2 ? sorted[sorted.length - 2] : sorted[0];

  const [leftId, setLeftId] = React.useState<string>(
    initialLeftVersionId ?? defaultLeft?.id ?? ""
  );
  const [rightId, setRightId] = React.useState<string>(
    initialRightVersionId ?? defaultRight?.id ?? ""
  );
  const [mode, setMode] = React.useState<"slider" | "split">("slider");
  const [position, setPosition] = React.useState<number>(50);
  const [dragging, setDragging] = React.useState(false);

  const stageRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!sorted.some((v) => v.id === leftId) && defaultLeft) {
      setLeftId(defaultLeft.id);
    }
    if (!sorted.some((v) => v.id === rightId) && defaultRight) {
      setRightId(defaultRight.id);
    }
  }, [sorted, leftId, rightId, defaultLeft, defaultRight]);

  const leftVersion = sorted.find((v) => v.id === leftId) ?? defaultLeft;
  const rightVersion = sorted.find((v) => v.id === rightId) ?? defaultRight;

  function updatePositionFromClientX(clientX: number) {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width === 0) return;
    const next = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.min(100, Math.max(0, Math.round(next * 10) / 10)));
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePositionFromClientX(e.clientX);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    updatePositionFromClientX(e.clientX);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragging) {
      setDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }

  function handleSliderKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPosition((p) => Math.max(0, p - 2));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPosition((p) => Math.min(100, p + 2));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPosition(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setPosition(100);
    }
  }

  if (sorted.length < 2 || !leftVersion || !rightVersion) {
    return (
      <EmptyState
        icon={<SlidersHorizontal className="h-5 w-5" />}
        title="Comparison requires at least 2 versions"
        description="Upload a revised version (V2+) to inspect pixel-accurate changes side by side."
        className={className}
      />
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-[#E4E4E7] bg-white",
        className
      )}
    >
      {/* Compare Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {sorted.length > 2 ? (
            <>
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-[#71717A]">Before:</span>
                <div className="w-28">
                  <Select
                    aria-label="Select left comparison version"
                    value={leftVersion.id}
                    onChange={(e) => setLeftId(e.target.value)}
                    className="h-8 text-xs"
                  >
                    {sorted.map((v) => (
                      <option key={v.id} value={v.id}>
                        V{v.versionNumber} {v.label ? `— ${v.label}` : ""}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <span className="text-[#A1A1AA]">vs</span>

              <div className="flex items-center gap-1.5">
                <span className="font-medium text-[#71717A]">After:</span>
                <div className="w-28">
                  <Select
                    aria-label="Select right comparison version"
                    value={rightVersion.id}
                    onChange={(e) => setRightId(e.target.value)}
                    className="h-8 text-xs"
                  >
                    {sorted.map((v) => (
                      <option key={v.id} value={v.id}>
                        V{v.versionNumber} {v.label ? `— ${v.label}` : ""}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 font-medium text-[#09090B]">
              <span className="rounded-md border border-[#E4E4E7] bg-white px-2 py-0.5 font-mono text-[11px]">
                V{leftVersion.versionNumber}
              </span>
              <span className="text-[#A1A1AA]">→</span>
              <span className="rounded-md bg-[#18181B] px-2 py-0.5 font-mono text-[11px] text-white">
                V{rightVersion.versionNumber}
              </span>
              <span className="hidden sm:inline text-[#71717A] font-normal">
                Drag handle to compare revisions
              </span>
            </div>
          )}
        </div>

        {/* Mode Segmented Toggle */}
        <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setMode("slider")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              mode === "slider"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Slider Overlay
          </button>
          <button
            type="button"
            onClick={() => setMode("split")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              mode === "split"
                ? "bg-[#18181B] text-white"
                : "text-[#52525B] hover:text-[#09090B]"
            )}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            Side-by-Side Split
          </button>
        </div>
      </div>

      {/* Stage */}
      {mode === "slider" ? (
        <div className="bg-[#F4F4F5]/80 p-4 sm:p-6">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative mx-auto max-w-4xl overflow-hidden rounded-lg border border-[#E4E4E7] bg-white select-none touch-none cursor-ew-resize shadow-[0_4px_24px_rgba(9,9,11,0.06)]"
          >
            {/* Base Layer: Right / Newer Version */}
            <img
              src={rightVersion.imageUrl}
              alt={`Version ${rightVersion.versionNumber}`}
              draggable={false}
              className="block w-full max-h-[68vh] object-contain"
            />

            {/* Clipped Overlay Layer: Left / Previous Version */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                clipPath: `inset(0 ${100 - position}% 0 0)`,
              }}
            >
              <img
                src={leftVersion.imageUrl}
                alt={`Version ${leftVersion.versionNumber}`}
                draggable={false}
                className="block h-full w-full object-contain"
              />
            </div>

            {/* Floating Version Labels */}
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-white/25 bg-[#18181B]/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
              <span className="font-mono">V{leftVersion.versionNumber}</span>
              <span className="text-[11px] text-white/75">Before</span>
            </div>

            <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-white/25 bg-[var(--brand-accent)]/90 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
              <span className="font-mono">V{rightVersion.versionNumber}</span>
              <span className="text-[11px] text-white/85">After</span>
            </div>

            {/* Divider Line & Handle */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="Version comparison divider"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(position)}
              onKeyDown={handleSliderKeyDown}
              style={{ left: `${position}%` }}
              className="absolute top-0 bottom-0 z-20 -translate-x-1/2 flex flex-col items-center justify-center focus-visible:outline-none group"
            >
              <div className="h-full w-[2px] bg-white shadow-[0_0_0_1px_rgba(9,9,11,0.2)]" />
              <div
                className={cn(
                  "absolute top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#18181B] shadow-md transition-transform group-focus-visible:ring-2 group-focus-visible:ring-[var(--brand-accent)]",
                  dragging && "scale-110 border-[var(--brand-accent)] text-[var(--brand-accent)]"
                )}
              >
                <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="absolute bottom-3 rounded-full bg-[#18181B]/85 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur-xs">
                {Math.round(position)}%
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 bg-[#F4F4F5]/80 p-4 sm:grid-cols-2 sm:p-6">
          {[
            { version: leftVersion, tag: "Before", accent: false },
            { version: rightVersion, tag: "After", accent: true },
          ].map(({ version, tag, accent }) => (
            <div
              key={`${tag}-${version.id}`}
              className="flex flex-col overflow-hidden rounded-lg border border-[#E4E4E7] bg-white"
            >
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-3.5 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-[11px] font-medium",
                      accent
                        ? "bg-[var(--brand-accent)] text-white"
                        : "bg-[#F4F4F5] text-[#18181B]"
                    )}
                  >
                    V{version.versionNumber}
                  </span>
                  <span className="font-medium text-[#52525B]">{tag}</span>
                </div>
                {version.createdAt && (
                  <span className="text-[11px] text-[#A1A1AA]">
                    {formatDate(version.createdAt)}
                  </span>
                )}
              </div>
              <div className="flex flex-1 items-center justify-center bg-[#FAFAFA] p-3">
                <img
                  src={version.imageUrl}
                  alt={`Version ${version.versionNumber}`}
                  className="max-h-[58vh] w-auto max-w-full rounded object-contain"
                />
              </div>
              {version.changelog && (
                <div className="border-t border-[#E4E4E7] px-3.5 py-2 text-xs text-[#52525B]">
                  {version.changelog}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
