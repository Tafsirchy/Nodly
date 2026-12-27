import { redirect } from "next/navigation";
import { requirePageAuth } from "@/lib/rbac";
import { listWorkspaceInvoices } from "@/modules/invoices";
import { InvoicesClient } from "./invoices-client";

export const dynamic = "force-dynamic";

export default async function AgencyInvoicesPage() {
  const ctx = await requirePageAuth("agency");
  if (ctx.role !== "OWNER" && ctx.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const invoices = await listWorkspaceInvoices(ctx);

  return (
    <InvoicesClient
      invoices={invoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        description: inv.description,
        amount: inv.amount,
        currency: inv.currency,
        paymentMethod: inv.paymentMethod,
        trxId: inv.trxId,
        proofSignedUrl: inv.proofSignedUrl,
        status: inv.status,
        dueDate: inv.dueDate,
        paidAt: inv.paidAt,
        projectId: inv.project.id,
        projectTitle: inv.project.title,
        clientName: inv.project.client.companyName || inv.project.client.name,
      }))}
    />
  );
}
