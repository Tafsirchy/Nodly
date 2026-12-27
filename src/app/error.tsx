"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-5 text-lg font-semibold tracking-tight text-[#09090B]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
          An unexpected error interrupted this view. Your project data and audit logs remain safe.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-[11px] text-[#A1A1AA]">Ref: {error.digest}</p>
        )}
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-xs font-medium text-white transition hover:bg-[#27272A] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
