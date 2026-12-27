"use client";

import * as React from "react";
import { LogOut, PauseCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export default function SuspendedWorkspacePage() {
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]">
          <PauseCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-lg font-semibold text-[#09090B]">
          Workspace Temporarily Suspended
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
          Access to this agency workspace is currently paused by the platform administrator. All
          projects, deliverables, and audit records remain safely preserved.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Button variant="ink" onClick={handleSignOut} loading={signingOut}>
            <LogOut className="mr-1.5 h-4 w-4" />
            Sign Out &amp; Switch Account
          </Button>
          <p className="text-xs text-[#A1A1AA]">
            Need help? Contact your agency owner or platform support.
          </p>
        </div>
      </div>
    </div>
  );
}
