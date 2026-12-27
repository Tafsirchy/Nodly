import { requirePageAuth } from "@/lib/rbac";
import { getPlatformOverview, listAllUsers } from "@/modules/admin";
import { AdminDashboardClient } from "./admin-client";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const ctx = await requirePageAuth("super_admin");
  const [overview, users] = await Promise.all([
    getPlatformOverview(ctx),
    listAllUsers(ctx),
  ]);

  return (
    <AdminDashboardClient
      currentUserId={ctx.user.id}
      kpis={overview.kpis}
      adapters={overview.adapters}
      workspaces={overview.workspaces}
      users={users}
      globalActivity={overview.globalActivity}
    />
  );
}
