import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { getEmailAdapter } from "@/lib/adapters/email";
import { recordDevResetLink } from "@/lib/adapters/email/console.driver";
import { db } from "@/lib/db";
import { renderPasswordResetEmail } from "@/lib/email-templates";
import { getAuthSecret, getEnv } from "@/lib/env";

const env = getEnv();

const vercelProdOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : null;
const vercelPreviewOrigin = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : null;

const resolvedBaseUrl =
  env.BETTER_AUTH_URL ||
  vercelProdOrigin ||
  vercelPreviewOrigin ||
  env.NEXT_PUBLIC_APP_URL;

const trustedOrigins = Array.from(
  new Set(
    [
      env.NEXT_PUBLIC_APP_URL,
      env.BETTER_AUTH_URL,
      vercelProdOrigin,
      vercelPreviewOrigin,
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ].filter((u): u is string => Boolean(u))
  )
);

export const auth = betterAuth({
  secret: getAuthSecret(),
  baseURL: resolvedBaseUrl,
  trustedOrigins,
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  user: {
    fields: {
      image: "avatarUrl",
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    sendResetPassword: async ({ user, url }) => {
      recordDevResetLink(user.email, url);
      const membership = await db.workspaceMember.findFirst({
        where: { userId: user.id },
        include: { workspace: { select: { name: true, brandColor: true } } },
        orderBy: { createdAt: "asc" },
      });
      const workspaceName = membership?.workspace.name ?? "Nodly";
      const brandColor = membership?.workspace.brandColor ?? null;
      const html = renderPasswordResetEmail({
        workspaceName,
        brandColor,
        userName: user.name || "there",
        url,
      });
      await getEmailAdapter().sendNotification(
        user.email,
        `Reset your ${workspaceName} password`,
        html
      );
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  plugins: [
    magicLink({
      expiresIn: env.MAGIC_LINK_EXPIRY_MIN * 60,
      sendMagicLink: async ({ email, url }) => {
        const client = await db.client.findFirst({
          where: { email: email.toLowerCase() },
          include: { workspace: { select: { name: true } } },
        });
        const workspaceName = client?.workspace.name ?? "Nodly Workspace";
        await getEmailAdapter().sendMagicLink(email, url, workspaceName);
      },
    }),
    nextCookies(),
  ],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
