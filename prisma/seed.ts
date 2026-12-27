import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { DEMO_PASSWORD } from "../src/lib/demo";

const prisma = new PrismaClient();

async function upsertBetterAuthUser(params: {
  email: string;
  name: string;
  passwordHash: string;
  platformRole?: "USER" | "SUPER_ADMIN";
  avatarUrl?: string;
}) {
  const email = params.email.toLowerCase();
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: params.name,
      emailVerified: true,
      passwordHash: params.passwordHash,
      platformRole: params.platformRole ?? "USER",
      avatarUrl: params.avatarUrl ?? null,
    },
    create: {
      email,
      name: params.name,
      emailVerified: true,
      passwordHash: params.passwordHash,
      platformRole: params.platformRole ?? "USER",
      avatarUrl: params.avatarUrl ?? null,
    },
  });

  const existingAccount = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });

  if (existingAccount) {
    await prisma.account.update({
      where: { id: existingAccount.id },
      data: { password: params.passwordHash, accountId: user.id },
    });
  } else {
    await prisma.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: params.passwordHash,
      },
    });
  }

  return user;
}

async function main() {
  console.log("Seeding Nodly database...");
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  // 1. Workspace (with per-tenant BD paymentSettings)
  const studioKothaPaymentSettings = {
    bkash: {
      accountTitle: "Studio Kotha Digital",
      accountNumber: "01711-009482",
      branchOrType: "Merchant Account (Payment)",
      instructions:
        "Send exact BDT via bKash App -> Payment to Studio Kotha Digital, then enter your TrxID and receipt screenshot.",
    },
    nagad: {
      accountTitle: "Studio Kotha Digital",
      accountNumber: "01819-442105",
      branchOrType: "Merchant Account",
    },
    bank: {
      accountTitle: "Studio Kotha Digital Ltd.",
      accountNumber: "1501-204889310-001",
      branchOrType: "BRAC Bank PLC • Gulshan-1 Branch (Routing: 060261729)",
    },
  };

  const workspace = await prisma.workspace.upsert({
    where: { slug: "studio-kotha" },
    update: {
      name: "Studio Kotha",
      brandColor: "#0F766E",
      plan: "AGENCY",
      paymentSettings: studioKothaPaymentSettings,
    },
    create: {
      name: "Studio Kotha",
      slug: "studio-kotha",
      brandColor: "#0F766E",
      plan: "AGENCY",
      paymentSettings: studioKothaPaymentSettings,
    },
  });

  // 2. Users (Platform Super Admin, Agency Owner, Team Member, 2 Clients)
  const superAdmin = await upsertBetterAuthUser({
    email: "admin@nodly.app",
    name: "Platform Super Admin",
    passwordHash,
    platformRole: "SUPER_ADMIN",
  });

  const owner = await upsertBetterAuthUser({
    email: "owner@studiokotha.com",
    name: "Arafat Rahman",
    passwordHash,
  });

  const member = await upsertBetterAuthUser({
    email: "maya@studiokotha.com",
    name: "Maya Chowdhury",
    passwordHash,
  });

  const clientTariqUser = await upsertBetterAuthUser({
    email: "tariq@aranya.co",
    name: "Tariq Hasan",
    passwordHash,
  });

  const clientElenaUser = await upsertBetterAuthUser({
    email: "elena@northstar.io",
    name: "Elena Vance",
    passwordHash,
  });

  // 3. Workspace Memberships
  const memberships = [
    { userId: superAdmin.id, role: "OWNER" as const },
    { userId: owner.id, role: "OWNER" as const },
    { userId: member.id, role: "MEMBER" as const },
    { userId: clientTariqUser.id, role: "CLIENT" as const },
    { userId: clientElenaUser.id, role: "CLIENT" as const },
  ];

  for (const m of memberships) {
    await prisma.workspaceMember.upsert({
      where: {
        workspaceId_userId: { workspaceId: workspace.id, userId: m.userId },
      },
      update: { role: m.role },
      create: {
        workspaceId: workspace.id,
        userId: m.userId,
        role: m.role,
      },
    });
  }

  // 4. Clients
  const clientAranya = await prisma.client.upsert({
    where: {
      workspaceId_email: { workspaceId: workspace.id, email: "tariq@aranya.co" },
    },
    update: {
      userId: clientTariqUser.id,
      name: "Tariq Hasan",
      companyName: "Aranya Botanicals",
      phone: "+880 1711-298401",
    },
    create: {
      workspaceId: workspace.id,
      userId: clientTariqUser.id,
      name: "Tariq Hasan",
      companyName: "Aranya Botanicals",
      email: "tariq@aranya.co",
      phone: "+880 1711-298401",
      portalToken: "portal-aranya-botanicals-2026",
    },
  });

  const clientNorthstar = await prisma.client.upsert({
    where: {
      workspaceId_email: { workspaceId: workspace.id, email: "elena@northstar.io" },
    },
    update: {
      userId: clientElenaUser.id,
      name: "Elena Vance",
      companyName: "Northstar Analytics",
      phone: "+44 20 7946 0821",
    },
    create: {
      workspaceId: workspace.id,
      userId: clientElenaUser.id,
      name: "Elena Vance",
      companyName: "Northstar Analytics",
      email: "elena@northstar.io",
      phone: "+44 20 7946 0821",
      portalToken: "portal-northstar-analytics-2026",
    },
  });

  // Clean existing seeded projects for idempotent re-seed
  const existingProjects = await prisma.project.findMany({
    where: { workspaceId: workspace.id },
    select: { id: true },
  });
  if (existingProjects.length > 0) {
    console.log("Resetting seeded projects/invoices/activity for clean idempotent state...");
    await prisma.activityEvent.deleteMany({ where: { workspaceId: workspace.id } });
    await prisma.notification.deleteMany({ where: { workspaceId: workspace.id } });
    await prisma.invoice.deleteMany({ where: { workspaceId: workspace.id } });
    await prisma.project.deleteMany({ where: { workspaceId: workspace.id } });
  }

  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400 * 1000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400 * 1000);

  // 5. Projects (DESIGN, WEB, RETAINER)
  const projDesign = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      clientId: clientAranya.id,
      title: "Aranya Brand & Flagship Storefront",
      description:
        "Complete visual identity, luxury botanical packaging dielines, and high-converting editorial e-commerce storefront for Dhaka & international launch.",
      mode: "DESIGN",
      status: "ACTIVE",
      maxRevisions: 3,
      usedRevisions: 1,
      dueDate: daysFromNow(18),
    },
  });

  const projWeb = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      clientId: clientNorthstar.id,
      title: "Northstar Executive BI Web App",
      description:
        "Next.js analytics web platform with real-time ARR forecasting, board deck export, and responsive executive dashboards.",
      mode: "WEB",
      status: "ACTIVE",
      stagingUrl: "https://staging-northstar-bi.vercel.app",
      maxRevisions: 4,
      usedRevisions: 1,
      dueDate: daysFromNow(12),
    },
  });

  const projRetainer = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      clientId: clientAranya.id,
      title: "Q4 Creative & Conversion Retainer",
      description:
        "Monthly 40-hour design & CRO retainer covering seasonal campaign landings, email templates, and social art direction.",
      mode: "RETAINER",
      status: "ACTIVE",
      retainerHours: 40,
      maxRevisions: 5,
      usedRevisions: 0,
      dueDate: daysFromNow(28),
    },
  });

  // 6. Milestones & Tasks
  const ms1 = await prisma.milestone.create({
    data: {
      projectId: projDesign.id,
      title: "Brand Identity & Packaging",
      order: 1,
      status: "COMPLETED",
      dueDate: daysAgo(5),
      tasks: {
        create: [
          {
            title: "Finalize monogram & botanical palette",
            priority: "HIGH",
            status: "DONE",
            assigneeId: owner.id,
          },
          {
            title: "Deliver CMYK box dielines for 30ml serum",
            priority: "MEDIUM",
            status: "DONE",
            assigneeId: member.id,
          },
        ],
      },
    },
  });

  await prisma.milestone.create({
    data: {
      projectId: projDesign.id,
      title: "Storefront Homepage & Ritual Pages",
      order: 2,
      status: "IN_PROGRESS",
      dueDate: daysFromNow(7),
      tasks: {
        create: [
          {
            title: "Refine hero contrast & mobile navigation",
            priority: "HIGH",
            status: "DONE",
            assigneeId: member.id,
          },
          {
            title: "Incorporate client feedback on V2 hero pins",
            priority: "URGENT",
            status: "IN_PROGRESS",
            assigneeId: member.id,
            dueDate: daysFromNow(2),
          },
          {
            title: "Design checkout flow with bKash & COD toggle",
            priority: "MEDIUM",
            status: "TODO",
            assigneeId: owner.id,
            dueDate: daysFromNow(6),
          },
        ],
      },
    },
  });

  await prisma.milestone.create({
    data: {
      projectId: projWeb.id,
      title: "Staging Build & QA Sign-off",
      order: 1,
      status: "IN_PROGRESS",
      dueDate: daysFromNow(5),
      tasks: {
        create: [
          {
            title: "Fix cohort retention tooltip clipping on Safari",
            priority: "URGENT",
            status: "IN_PROGRESS",
            assigneeId: owner.id,
          },
          {
            title: "Replace bar chart with area forecast trajectory",
            priority: "HIGH",
            status: "DONE",
            assigneeId: member.id,
          },
        ],
      },
    },
  });

  await prisma.milestone.create({
    data: {
      projectId: projRetainer.id,
      title: "December Monsoon Campaign Assets",
      order: 1,
      status: "IN_PROGRESS",
      dueDate: daysFromNow(14),
      tasks: {
        create: [
          {
            title: "Produce 6 Instagram editorial story frames",
            priority: "MEDIUM",
            status: "IN_PROGRESS",
            assigneeId: member.id,
          },
          {
            title: "A/B test PDP trust strip copy",
            priority: "LOW",
            status: "TODO",
            assigneeId: owner.id,
          },
        ],
      },
    },
  });

  // 6b. Retainer Time Entries (visible to both Agency and Client)
  await prisma.timeEntry.createMany({
    data: [
      {
        projectId: projRetainer.id,
        userId: member.id,
        hours: 6.5,
        description: "Editorial story layout system & typography motion frames (4/6 complete)",
        loggedDate: daysAgo(4),
      },
      {
        projectId: projRetainer.id,
        userId: owner.id,
        hours: 4.0,
        description: "CRO audit on product detail page trust badges & mobile checkout friction",
        loggedDate: daysAgo(2),
      },
      {
        projectId: projRetainer.id,
        userId: member.id,
        hours: 7.5,
        description: "Monsoon seasonal email templates + hero dark-mode photography retouching",
        loggedDate: daysAgo(1),
      },
    ],
  });

  // 7. Deliverables, Versions, Visual Annotations & Approvals
  const delivHomepage = await prisma.deliverable.create({
    data: {
      projectId: projDesign.id,
      title: "Homepage Concept — Monsoon Edit",
      description:
        "Flagship storefront landing layout comparing warm editorial V1 against the refined deep-emerald V2 concept.",
      type: "FILE",
      currentVersion: 2,
      status: "IN_REVIEW",
      isLocked: false,
    },
  });

  const hpV1 = await prisma.deliverableVersion.create({
    data: {
      deliverableId: delivHomepage.id,
      versionNumber: 1,
      fileKey: "/demo-assets/aranya-homepage-v1.svg",
      fileName: "aranya-homepage-v1.svg",
      fileSize: 284120,
      mimeType: "image/svg+xml",
      changelog: "Initial editorial concept with warm linen background and serif hero.",
      uploadedById: member.id,
      createdAt: daysAgo(6),
    },
  });

  const hpV2 = await prisma.deliverableVersion.create({
    data: {
      deliverableId: delivHomepage.id,
      versionNumber: 2,
      fileKey: "/demo-assets/aranya-homepage-v2.svg",
      fileName: "aranya-homepage-v2.svg",
      fileSize: 312450,
      mimeType: "image/svg+xml",
      changelog:
        "Shifted to deep forest hero canvas, tightened navigation to 3 items, and unified emerald pricing cues.",
      uploadedById: member.id,
      createdAt: daysAgo(1),
    },
  });

  await prisma.annotation.createMany({
    data: [
      {
        versionId: hpV1.id,
        authorId: clientTariqUser.id,
        xPercent: 26,
        yPercent: 56,
        content: "The brown CTA feels a bit muted — can we try a richer botanical contrast in V2?",
        isResolved: true,
        createdAt: daysAgo(4),
      },
      {
        versionId: hpV2.id,
        authorId: clientTariqUser.id,
        xPercent: 21,
        yPercent: 34,
        content: "Love the 'Quiet Botanicals' serif hierarchy! Much more luxury than V1.",
        isResolved: false,
        createdAt: daysAgo(1),
      },
      {
        versionId: hpV2.id,
        authorId: clientTariqUser.id,
        xPercent: 77,
        yPercent: 39,
        content: "Can we make the glass bottle reflection 10% brighter before final export?",
        isResolved: false,
        createdAt: daysAgo(1),
      },
      {
        versionId: hpV2.id,
        authorId: owner.id,
        xPercent: 18,
        yPercent: 86,
        content: "Pricing now formatted cleanly in BDT (৳) with consistent card padding.",
        isResolved: true,
        createdAt: daysAgo(1),
      },
    ],
  });

  await prisma.approval.create({
    data: {
      deliverableId: delivHomepage.id,
      versionId: hpV1.id,
      reviewerId: clientTariqUser.id,
      decision: "CHANGES_REQUESTED",
      reason: "Please elevate the hero contrast and simplify the top navbar from 5 links to 3.",
      ipAddress: "103.112.54.18",
      createdAt: daysAgo(4),
    },
  });

  const delivPackaging = await prisma.deliverable.create({
    data: {
      projectId: projDesign.id,
      title: "Monogram & Box Packaging Dieline",
      description: "Print-ready monogram system, color swatches, and 30ml serum outer carton dieline.",
      type: "FILE",
      currentVersion: 1,
      status: "APPROVED",
      isLocked: true,
    },
  });

  const packV1 = await prisma.deliverableVersion.create({
    data: {
      deliverableId: delivPackaging.id,
      versionNumber: 1,
      fileKey: "/demo-assets/aranya-packaging-v1.svg",
      fileName: "aranya-packaging-v1.svg",
      fileSize: 198400,
      mimeType: "image/svg+xml",
      changelog: "Final CMYK packaging board and monogram lockups.",
      uploadedById: owner.id,
      createdAt: daysAgo(8),
    },
  });

  await prisma.approval.create({
    data: {
      deliverableId: delivPackaging.id,
      versionId: packV1.id,
      reviewerId: clientTariqUser.id,
      decision: "APPROVED",
      reason: "Signed off for press production in Dhaka.",
      ipAddress: "103.112.54.18",
      createdAt: daysAgo(5),
    },
  });

  const delivWeb = await prisma.deliverable.create({
    data: {
      projectId: projWeb.id,
      title: "Revenue Operations Dashboard — RC",
      description:
        "Staging UI build comparing dark-sidebar bar chart V1 vs. light gallery-canvas area forecast V2.",
      type: "FILE",
      currentVersion: 2,
      status: "IN_REVIEW",
      isLocked: false,
    },
  });

  await prisma.deliverableVersion.create({
    data: {
      deliverableId: delivWeb.id,
      versionNumber: 1,
      fileKey: "/demo-assets/northstar-dashboard-v1.svg",
      fileName: "northstar-dashboard-v1.svg",
      fileSize: 224100,
      mimeType: "image/svg+xml",
      changelog: "Initial staging build with dark sidebar and monthly bar chart.",
      uploadedById: owner.id,
      createdAt: daysAgo(5),
    },
  });

  const webV2 = await prisma.deliverableVersion.create({
    data: {
      deliverableId: delivWeb.id,
      versionNumber: 2,
      fileKey: "/demo-assets/northstar-dashboard-v2.svg",
      fileName: "northstar-dashboard-v2.svg",
      fileSize: 248900,
      mimeType: "image/svg+xml",
      changelog: "Switched to light sidebar, added QoQ delta pills and live ARR trajectory area chart.",
      uploadedById: owner.id,
      createdAt: daysAgo(1),
    },
  });

  await prisma.annotation.create({
    data: {
      versionId: webV2.id,
      authorId: clientElenaUser.id,
      xPercent: 84,
      yPercent: 6,
      content: "Love the 'Export Board Deck' button placement — ready to approve once Safari tooltip fix lands.",
      isResolved: false,
      createdAt: daysAgo(1),
    },
  });

  // 8. Comments (CLIENT + INTERNAL separation)
  await prisma.comment.createMany({
    data: [
      {
        projectId: projDesign.id,
        deliverableId: delivHomepage.id,
        authorId: member.id,
        body: "Uploaded V2 of the Monsoon Edit homepage! Use the Compare slider to check the updated hero contrast against V1.",
        visibility: "CLIENT",
        createdAt: daysAgo(1),
      },
      {
        projectId: projDesign.id,
        deliverableId: delivHomepage.id,
        authorId: owner.id,
        body: "Internal note: Keep final vector source files locked in R2 until INV-2026-002 bKash payment is verified.",
        visibility: "INTERNAL",
        createdAt: daysAgo(1),
      },
      {
        projectId: projDesign.id,
        authorId: clientTariqUser.id,
        body: "Just transferred ৳85,000 via bKash for Milestone 2 and uploaded the receipt screenshot.",
        visibility: "CLIENT",
        createdAt: daysAgo(1),
      },
      {
        projectId: projWeb.id,
        authorId: owner.id,
        body: "Internal QA: Double-check PgBouncer query latency before Elena's Friday board demo.",
        visibility: "INTERNAL",
        createdAt: daysAgo(2),
      },
      {
        projectId: projWeb.id,
        authorId: clientElenaUser.id,
        body: "The new ARR forecast area chart looks super crisp. Reviewing with our CFO this afternoon.",
        visibility: "CLIENT",
        createdAt: daysAgo(1),
      },
    ],
  });

  // 9. Hybrid Invoices (BDT bKash/Nagad + USD Stripe)
  const inv1 = await prisma.invoice.create({
    data: {
      workspaceId: workspace.id,
      projectId: projDesign.id,
      invoiceNumber: "INV-2026-001",
      description: "Milestone 1 — Brand Identity & Packaging System (50% Deposit)",
      amount: 120000,
      currency: "BDT",
      paymentMethod: "BKASH",
      trxId: "BKH81M42PQ",
      proofFileKey: "/demo-assets/bkash-proof-sample.svg",
      status: "PAID",
      dueDate: daysAgo(10),
      paidAt: daysAgo(11),
    },
  });

  const inv2 = await prisma.invoice.create({
    data: {
      workspaceId: workspace.id,
      projectId: projDesign.id,
      invoiceNumber: "INV-2026-002",
      description: "Milestone 2 — Flagship Storefront UI & Interactive Prototype",
      amount: 85000,
      currency: "BDT",
      paymentMethod: "BKASH",
      trxId: "BKH94K28XM",
      proofFileKey: "/demo-assets/bkash-proof-sample.svg",
      status: "VERIFYING",
      dueDate: daysFromNow(3),
    },
  });

  const inv3 = await prisma.invoice.create({
    data: {
      workspaceId: workspace.id,
      projectId: projWeb.id,
      invoiceNumber: "INV-2026-003",
      description: "Northstar BI — Staging Delivery & Frontend Engineering Sprint",
      amount: 4800,
      currency: "USD",
      paymentMethod: "STRIPE",
      status: "SENT",
      dueDate: daysFromNow(7),
    },
  });

  const inv4 = await prisma.invoice.create({
    data: {
      workspaceId: workspace.id,
      projectId: projRetainer.id,
      invoiceNumber: "INV-2026-004",
      description: "December 2026 Creative & Conversion Retainer (40 hrs)",
      amount: 45000,
      currency: "BDT",
      paymentMethod: "NAGAD",
      status: "SENT",
      dueDate: daysFromNow(10),
    },
  });

  // 10. Immutable Activity Events (Audit Trail)
  await prisma.activityEvent.createMany({
    data: [
      {
        workspaceId: workspace.id,
        projectId: projDesign.id,
        actorId: owner.id,
        action: "MILESTONE_COMPLETED",
        entityType: "Milestone",
        entityId: ms1.id,
        metadata: { title: ms1.title },
        createdAt: daysAgo(5),
      },
      {
        workspaceId: workspace.id,
        projectId: projDesign.id,
        actorId: clientTariqUser.id,
        action: "DELIVERABLE_APPROVED",
        entityType: "Deliverable",
        entityId: delivPackaging.id,
        metadata: { title: delivPackaging.title, version: 1, locked: true },
        createdAt: daysAgo(5),
      },
      {
        workspaceId: workspace.id,
        projectId: projDesign.id,
        actorId: clientTariqUser.id,
        action: "REVISION_REQUESTED",
        entityType: "Deliverable",
        entityId: delivHomepage.id,
        metadata: { title: delivHomepage.title, version: 1, usedRevisions: 1, maxRevisions: 3 },
        createdAt: daysAgo(4),
      },
      {
        workspaceId: workspace.id,
        projectId: projDesign.id,
        actorId: member.id,
        action: "DELIVERABLE_VERSION_UPLOADED",
        entityType: "DeliverableVersion",
        entityId: hpV2.id,
        metadata: { title: delivHomepage.title, version: 2 },
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        projectId: projDesign.id,
        actorId: clientTariqUser.id,
        action: "INVOICE_PROOF_SUBMITTED",
        entityType: "Invoice",
        entityId: inv2.id,
        metadata: { invoiceNumber: inv2.invoiceNumber, paymentMethod: "BKASH", trxId: "BKH94K28XM" },
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        projectId: projWeb.id,
        actorId: owner.id,
        action: "INVOICE_CREATED",
        entityType: "Invoice",
        entityId: inv3.id,
        metadata: { invoiceNumber: inv3.invoiceNumber, amount: 4800, currency: "USD" },
        createdAt: daysAgo(2),
      },
      {
        workspaceId: workspace.id,
        projectId: projDesign.id,
        actorId: owner.id,
        action: "INVOICE_MARKED_PAID",
        entityType: "Invoice",
        entityId: inv1.id,
        metadata: { invoiceNumber: inv1.invoiceNumber, amount: 120000, currency: "BDT" },
        createdAt: daysAgo(11),
      },
      {
        workspaceId: workspace.id,
        projectId: projRetainer.id,
        actorId: owner.id,
        action: "INVOICE_CREATED",
        entityType: "Invoice",
        entityId: inv4.id,
        metadata: { invoiceNumber: inv4.invoiceNumber, amount: 45000, currency: "BDT" },
        createdAt: daysAgo(1),
      },
    ],
  });

  // 10b. Seed realistic In-App Notifications across Owner, Member & Client
  await prisma.notification.createMany({
    data: [
      {
        workspaceId: workspace.id,
        userId: owner.id,
        type: "INVOICE_PROOF_SUBMITTED",
        title: "bKash proof submitted · INV-2026-002",
        body: "Tariq Hasan submitted TrxID BKH94K28XM for ৳85,000. Ready for 1-click verification.",
        linkUrl: "/dashboard",
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        userId: owner.id,
        type: "ANNOTATION_CREATED",
        title: "New visual pin on Homepage Concept V2",
        body: "Tariq Hasan pinned feedback at (77%, 39%): \"Can we make the glass bottle reflection 10% brighter?\"",
        linkUrl: `/projects/${projDesign.id}?tab=deliverables&deliverable=${delivHomepage.id}`,
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        userId: superAdmin.id,
        type: "INVOICE_PROOF_SUBMITTED",
        title: "bKash proof submitted · INV-2026-002",
        body: "Tariq Hasan submitted TrxID BKH94K28XM for ৳85,000 on Studio Kotha.",
        linkUrl: "/dashboard",
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        userId: member.id,
        type: "ANNOTATION_CREATED",
        title: "Client pinned feedback on Homepage V2",
        body: "Tariq Hasan left 2 new pins on Homepage Concept — Monsoon Edit.",
        linkUrl: `/projects/${projDesign.id}?tab=deliverables&deliverable=${delivHomepage.id}`,
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        userId: clientTariqUser.id,
        type: "DELIVERABLE_IN_REVIEW",
        title: "Homepage Concept V2 is ready for your Nod",
        body: "Maya Chowdhury published V2 of Aranya Brand & Flagship Storefront. Compare V1 vs V2 in your portal.",
        linkUrl: `/portal/projects/${projDesign.id}?tab=deliverables&deliverable=${delivHomepage.id}`,
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        userId: clientTariqUser.id,
        type: "INVOICE_SENT",
        title: "Invoice INV-2026-004 issued (৳45,000)",
        body: "December 2026 Creative & Conversion Retainer is ready for Nagad/bKash/Bank payment.",
        linkUrl: `/portal/projects/${projRetainer.id}?tab=invoices`,
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        workspaceId: workspace.id,
        userId: clientElenaUser.id,
        type: "DELIVERABLE_IN_REVIEW",
        title: "Revenue Operations Dashboard V2 ready",
        body: "Studio Kotha uploaded the RC build with live ARR area forecast.",
        linkUrl: `/portal/projects/${projWeb.id}?tab=deliverables&deliverable=${delivWeb.id}`,
        isRead: false,
        createdAt: daysAgo(1),
      },
    ],
  });

  // 11. Second Tenant Workspace (distinct per-tenant BD paymentSettings)
  const pixelPulsePaymentSettings = {
    bkash: {
      accountTitle: "Pixel & Pulse Studio",
      accountNumber: "01912-887321",
      branchOrType: "Merchant Account (Payment)",
    },
    nagad: {
      accountTitle: "Pixel & Pulse Studio",
      accountNumber: "01678-334910",
      branchOrType: "Merchant Account",
    },
    bank: {
      accountTitle: "Pixel & Pulse Studio",
      accountNumber: "2050-198842100-004",
      branchOrType: "City Bank PLC • Banani Branch (Routing: 225260434)",
    },
  };

  const secondWorkspace = await prisma.workspace.upsert({
    where: { slug: "pixel-pulse" },
    update: {
      name: "Pixel & Pulse Studio",
      brandColor: "#1D4ED8",
      plan: "TEAM",
      isSuspended: false,
      paymentSettings: pixelPulsePaymentSettings,
    },
    create: {
      name: "Pixel & Pulse Studio",
      slug: "pixel-pulse",
      brandColor: "#1D4ED8",
      plan: "TEAM",
      isSuspended: false,
      paymentSettings: pixelPulsePaymentSettings,
    },
  });

  const nadia = await upsertBetterAuthUser({
    email: "nadia@pixelpulse.co",
    name: "Nadia Karim",
    passwordHash,
  });

  await prisma.workspaceMember.upsert({
    where: {
      workspaceId_userId: { workspaceId: secondWorkspace.id, userId: nadia.id },
    },
    update: { role: "OWNER" },
    create: {
      workspaceId: secondWorkspace.id,
      userId: nadia.id,
      role: "OWNER",
    },
  });

  const secondClient = await prisma.client.upsert({
    where: {
      workspaceId_email: { workspaceId: secondWorkspace.id, email: "rafiul@kinetix.bd" },
    },
    update: {
      name: "Rafiul Islam",
      companyName: "Kinetix Logistics BD",
    },
    create: {
      workspaceId: secondWorkspace.id,
      name: "Rafiul Islam",
      companyName: "Kinetix Logistics BD",
      email: "rafiul@kinetix.bd",
      portalToken: "portal-kinetix-logistics-2026",
    },
  });

  const existingSecondProjects = await prisma.project.count({
    where: { workspaceId: secondWorkspace.id },
  });
  if (existingSecondProjects === 0) {
    const p2 = await prisma.project.create({
      data: {
        workspaceId: secondWorkspace.id,
        clientId: secondClient.id,
        title: "Kinetix Fleet Tracking Portal",
        description: "Real-time delivery tracking dashboard and shipper portal.",
        mode: "WEB",
        status: "ACTIVE",
        maxRevisions: 3,
        usedRevisions: 0,
        dueDate: daysFromNow(21),
      },
    });
    await prisma.invoice.create({
      data: {
        workspaceId: secondWorkspace.id,
        projectId: p2.id,
        invoiceNumber: "PP-2026-001",
        description: "Phase 1 — Fleet Portal Architecture & UI",
        amount: 65000,
        currency: "BDT",
        paymentMethod: "BANK_TRANSFER",
        trxId: "BRAC-8829104",
        status: "PAID",
        dueDate: daysAgo(3),
        paidAt: daysAgo(4),
      },
    });
    await prisma.activityEvent.create({
      data: {
        workspaceId: secondWorkspace.id,
        projectId: p2.id,
        actorId: nadia.id,
        action: "PROJECT_CREATED",
        entityType: "Project",
        entityId: p2.id,
        metadata: { title: p2.title },
      },
    });
  }

  console.log("Seed completed successfully!");
  console.log("Demo accounts (password:", DEMO_PASSWORD, "):");
  console.log("  Super Admin: admin@nodly.app  (Platform Control Center /admin)");
  console.log("  Owner:       owner@studiokotha.com");
  console.log("  Member:      maya@studiokotha.com");
  console.log("  Client BD:   tariq@aranya.co (Aranya Botanicals - BDT)");
  console.log("  Client USD:  elena@northstar.io (Northstar Analytics - USD)");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
