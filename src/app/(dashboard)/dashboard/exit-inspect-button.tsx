"use client";

import * as React from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function ExitInspectBanner({ workspaceName }: { workspaceName: string }) {
  const router = useRouter();
  const [exiting, setExiting] = React.useState(false);

  async function handleExit() {
    setExiting(true);
    try {
      await fetch("/api/v1/admin/switch-workspace", { method: "DELETE" });
      router.push("/admin");
      router.refresh();
    } finally {
      setExiting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#18181B] bg-[#18181B] px-4 py-3 text-xs text-white">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-[#2DD4BF]" />
        <span>
          <strong>Super Admin Inspection Mode:</strong> You are viewing{" "}
          <span className="underline underline-offset-2">{workspaceName}</span> with full Owner
          privileges.
        </span>
      </div>
      <Button
        size="sm"
        variant="outline"
        loading={exiting}
        onClick={handleExit}
        className="h-7 border-white/20 bg-white/10 text-white hover:bg-white/20"
      >
        <ArrowLeft className="mr-1 h-3 w-3" />
        Exit to /admin
      </Button>
    </div>
  );
}
