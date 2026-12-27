import { ResetPasswordClient } from "./reset-password-client";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const sp = await searchParams;
  return <ResetPasswordClient token={sp.token ?? ""} urlError={sp.error} />;
}
