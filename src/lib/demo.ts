import type { MemberRole, PlatformRole } from "@prisma/client";

export interface DemoPersona {
  email: string;
  name: string;
  role: MemberRole;
  platformRole?: PlatformRole;
  title: string;
  description: string;
  redirectTo: string;
}

export const DEMO_PASSWORD = "nodly-demo-password-2026";

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    email: "admin@nodly.app",
    name: "Platform Super Admin",
    role: "OWNER",
    platformRole: "SUPER_ADMIN",
    title: "Super Admin (You)",
    description:
      "Full SaaS platform control — manage all workspaces, plans, suspensions, users & global logs.",
    redirectTo: "/admin",
  },
  {
    email: "owner@studiokotha.com",
    name: "Arafat Rahman",
    role: "OWNER",
    platformRole: "USER",
    title: "Agency Owner",
    description:
      "Full workspace control, white-label branding, billing verification & audit logs.",
    redirectTo: "/dashboard",
  },
  {
    email: "maya@studiokotha.com",
    name: "Maya Chowdhury",
    role: "MEMBER",
    platformRole: "USER",
    title: "Team Member",
    description:
      "Manage projects, upload deliverable versions, and post internal team comments.",
    redirectTo: "/dashboard",
  },
  {
    email: "tariq@aranya.co",
    name: "Tariq Hasan",
    role: "CLIENT",
    platformRole: "USER",
    title: "Client (Bangladesh)",
    description:
      "Portal view for Aranya Botanicals — visual pins, version compare & bKash/Nagad billing.",
    redirectTo: "/portal",
  },
  {
    email: "elena@northstar.io",
    name: "Elena Vance",
    role: "CLIENT",
    platformRole: "USER",
    title: "Client (Global / Stripe)",
    description:
      "Portal view for Northstar Analytics — staging review & USD Stripe checkout.",
    redirectTo: "/portal",
  },
];
