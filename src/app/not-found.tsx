import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]">
          <Compass className="h-5 w-5" />
        </div>
        <p className="mt-5 font-mono text-xs text-[#71717A]">404</p>
        <h1 className="mt-1 text-lg font-semibold tracking-tight text-[#09090B]">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
          The workspace, project, or link you requested doesn&apos;t exist or belongs to another
          tenant.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-xs font-medium text-white transition hover:bg-[#27272A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return Home
          </Link>
          <Link
            href="/login"
            className="inline-flex h-9 items-center rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#09090B] transition hover:bg-[#F4F4F5]"
          >
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
