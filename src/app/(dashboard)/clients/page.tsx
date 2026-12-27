import { requirePageAuth } from "@/lib/rbac";
import { listClients } from "@/modules/clients";
import { ClientsClient } from "./clients-client";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const ctx = await requirePageAuth("agency");
  const clients = await listClients(ctx);

  return <ClientsClient clients={clients} />;
}
