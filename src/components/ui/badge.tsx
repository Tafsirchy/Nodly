import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-[-0.005em] whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
        approved: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
        review: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
        revision: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
        urgent: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
        draft: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
        accent:
          "bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] border-[var(--brand-accent)]/25",
        ink: "bg-[#18181B] text-white border-[#18181B]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full bg-current opacity-80 shrink-0"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export type NodlyStatusValue =
  | "APPROVED"
  | "PAID"
  | "DONE"
  | "COMPLETED"
  | "IN_REVIEW"
  | "ACTIVE"
  | "SENT"
  | "IN_PROGRESS"
  | "REVISION_REQUESTED"
  | "CHANGES_REQUESTED"
  | "VERIFYING"
  | "ON_HOLD"
  | "OVERDUE"
  | "URGENT"
  | "HIGH"
  | "MEDIUM"
  | "LOW"
  | "DRAFT"
  | "ARCHIVED"
  | "PENDING"
  | "TODO"
  | "WEB"
  | "DESIGN"
  | "RETAINER"
  | "INTERNAL"
  | "CLIENT"
  | "STRIPE"
  | "BKASH"
  | "NAGAD"
  | "BANK_TRANSFER"
  | "OWNER"
  | "ADMIN"
  | "MEMBER"
  | (string & {});

interface StatusMeta {
  label: string;
  classes: string;
  dotColor?: string;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  // Approved / Success (Emerald Low-Anxiety)
  APPROVED: {
    label: "Approved",
    classes: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dotColor: "bg-[#047857]",
  },
  PAID: {
    label: "Paid",
    classes: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dotColor: "bg-[#047857]",
  },
  DONE: {
    label: "Done",
    classes: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dotColor: "bg-[#047857]",
  },
  COMPLETED: {
    label: "Completed",
    classes: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dotColor: "bg-[#047857]",
  },

  // In Review / Active (Calm Sky)
  IN_REVIEW: {
    label: "In Review",
    classes: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
    dotColor: "bg-[#0369A1]",
  },
  ACTIVE: {
    label: "Active",
    classes: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
    dotColor: "bg-[#0369A1]",
  },
  SENT: {
    label: "Sent",
    classes: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
    dotColor: "bg-[#0369A1]",
  },
  IN_PROGRESS: {
    label: "In Progress",
    classes: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
    dotColor: "bg-[#0369A1]",
  },

  // Revision / Verifying / On Hold (Calm Amber — never harsh red)
  REVISION_REQUESTED: {
    label: "Revision Requested",
    classes: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dotColor: "bg-[#B45309]",
  },
  CHANGES_REQUESTED: {
    label: "Changes Requested",
    classes: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dotColor: "bg-[#B45309]",
  },
  VERIFYING: {
    label: "Verifying Payment",
    classes: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dotColor: "bg-[#B45309]",
  },
  ON_HOLD: {
    label: "On Hold",
    classes: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dotColor: "bg-[#B45309]",
  },

  // Overdue / Urgent (Muted Rose)
  OVERDUE: {
    label: "Overdue",
    classes: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
    dotColor: "bg-[#BE123C]",
  },
  URGENT: {
    label: "Urgent",
    classes: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
    dotColor: "bg-[#BE123C]",
  },
  HIGH: {
    label: "High",
    classes: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dotColor: "bg-[#B45309]",
  },
  MEDIUM: {
    label: "Medium",
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
  },
  LOW: {
    label: "Low",
    classes: "bg-[#F4F4F5] text-[#71717A] border-[#E4E4E7]",
  },

  // Draft / Archived / Pending / Todo (Editorial Neutral)
  DRAFT: {
    label: "Draft",
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
    dotColor: "bg-[#71717A]",
  },
  ARCHIVED: {
    label: "Archived",
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
  },
  PENDING: {
    label: "Pending",
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
    dotColor: "bg-[#A1A1AA]",
  },
  TODO: {
    label: "To Do",
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
    dotColor: "bg-[#A1A1AA]",
  },

  // Project Modes
  WEB: {
    label: "Web Build",
    classes: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
  },
  DESIGN: {
    label: "Design",
    classes: "bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] border-[var(--brand-accent)]/25",
  },
  RETAINER: {
    label: "Retainer",
    classes: "bg-[#F4F4F5] text-[#18181B] border-[#D4D4D8]",
  },

  // Comment Visibility
  INTERNAL: {
    label: "Internal Only",
    classes: "bg-[#F4F4F5] text-[#3F3F46] border-[#D4D4D8]",
  },
  CLIENT: {
    label: "Client Visible",
    classes: "bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] border-[var(--brand-accent)]/25",
  },

  // Payment Methods
  STRIPE: {
    label: "Stripe",
    classes: "bg-[#F4F4F5] text-[#18181B] border-[#E4E4E7]",
  },
  BKASH: {
    label: "bKash",
    classes: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
  },
  NAGAD: {
    label: "Nagad",
    classes: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  },
  BANK_TRANSFER: {
    label: "Bank Transfer",
    classes: "bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]",
  },

  // Member Roles
  OWNER: {
    label: "Owner",
    classes: "bg-[#18181B] text-white border-[#18181B]",
  },
  ADMIN: {
    label: "Admin",
    classes: "bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] border-[var(--brand-accent)]/25",
  },
  MEMBER: {
    label: "Team",
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
  },
};

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: NodlyStatusValue;
  label?: string;
  showDot?: boolean;
}

export function StatusBadge({
  status,
  label,
  showDot = false,
  className,
  ...props
}: StatusBadgeProps) {
  const key = String(status).toUpperCase();
  const meta = STATUS_MAP[key] ?? {
    label: key
      .split("_")
      .map((s) => s.charAt(0) + s.slice(1).toLowerCase())
      .join(" "),
    classes: "bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-[-0.005em] whitespace-nowrap",
        meta.classes,
        className
      )}
      {...props}
    >
      {showDot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", meta.dotColor ?? "bg-current")}
          aria-hidden="true"
        />
      )}
      {label ?? meta.label}
    </span>
  );
}
