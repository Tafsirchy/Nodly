import crypto from "node:crypto";
import { renderMagicLinkEmail } from "@/lib/email-templates";
import type { EmailAdapter } from "./interface";

export interface DevEmailOutboxEntry {
  id: string;
  to: string;
  subject: string;
  html: string;
  sentAt: string;
  kind: "magic_link" | "reset_password" | "notification";
  actionUrl?: string;
}

const globalMailBox = globalThis as unknown as {
  __nodlyDevMagicLinks?: Map<string, { url: string; workspaceName: string; sentAt: string }>;
  __nodlyDevResetLinks?: Map<string, { url: string; sentAt: string }>;
  __nodlyDevEmailOutbox?: DevEmailOutboxEntry[];
};

const devMagicLinks = (globalMailBox.__nodlyDevMagicLinks ??= new Map());
const devResetLinks = (globalMailBox.__nodlyDevResetLinks ??= new Map());
const devEmailOutbox = (globalMailBox.__nodlyDevEmailOutbox ??= []);

export function getLastDevMagicLink(email: string) {
  return devMagicLinks.get(email.toLowerCase()) ?? null;
}

export function recordDevResetLink(email: string, url: string) {
  devResetLinks.set(email.toLowerCase(), { url, sentAt: new Date().toISOString() });
}

export function getLastDevResetLink(email: string) {
  return devResetLinks.get(email.toLowerCase()) ?? null;
}

export function getDevEmailOutbox(): DevEmailOutboxEntry[] {
  return [...devEmailOutbox].slice(0, 25);
}

export class ConsoleEmailDriver implements EmailAdapter {
  async sendMagicLink(to: string, url: string, workspaceName: string): Promise<void> {
    devMagicLinks.set(to.toLowerCase(), {
      url,
      workspaceName,
      sentAt: new Date().toISOString(),
    });
    const html = renderMagicLinkEmail({ workspaceName, url });
    devEmailOutbox.unshift({
      id: `em_dev_${crypto.randomBytes(6).toString("hex")}`,
      to,
      subject: `Sign in to ${workspaceName} Client Portal`,
      html,
      sentAt: new Date().toISOString(),
      kind: "magic_link",
      actionUrl: url,
    });
    if (devEmailOutbox.length > 40) devEmailOutbox.pop();

    console.info(
      [
        "",
        "┌──────────────────────────────────────────────────────────────┐",
        `│ [NODLY EMAIL: CONSOLE DRIVER] Magic Link for ${workspaceName}`,
        `│ To:  ${to}`,
        `│ URL: ${url}`,
        "└──────────────────────────────────────────────────────────────┘",
        "",
      ].join("\n")
    );
  }

  async sendNotification(to: string, subject: string, html: string): Promise<void> {
    const isReset = subject.toLowerCase().includes("reset");
    devEmailOutbox.unshift({
      id: `em_dev_${crypto.randomBytes(6).toString("hex")}`,
      to,
      subject,
      html,
      sentAt: new Date().toISOString(),
      kind: isReset ? "reset_password" : "notification",
    });
    if (devEmailOutbox.length > 40) devEmailOutbox.pop();

    console.info(
      [
        "",
        "┌──────────────────────────────────────────────────────────────┐",
        `│ [NODLY EMAIL: CONSOLE DRIVER] Notification`,
        `│ To:      ${to}`,
        `│ Subject: ${subject}`,
        `│ Preview: ${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 140)}`,
        "└──────────────────────────────────────────────────────────────┘",
        "",
      ].join("\n")
    );
  }
}
