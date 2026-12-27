import { Resend } from "resend";
import { renderMagicLinkEmail } from "@/lib/email-templates";
import { getEnv } from "@/lib/env";
import type { EmailAdapter } from "./interface";

export class ResendEmailDriver implements EmailAdapter {
  private client: Resend;
  private from: string;

  constructor() {
    const env = getEnv();
    if (!env.RESEND_API_KEY) {
      throw new Error("EMAIL_DRIVER=resend requires RESEND_API_KEY");
    }
    this.client = new Resend(env.RESEND_API_KEY);
    this.from = env.EMAIL_FROM;
  }

  async sendMagicLink(to: string, url: string, workspaceName: string): Promise<void> {
    const html = renderMagicLinkEmail({
      workspaceName,
      url,
      expiryMin: getEnv().MAGIC_LINK_EXPIRY_MIN,
    });
    await this.client.emails.send({
      from: this.from,
      to,
      subject: `Sign in to ${workspaceName} Client Portal`,
      html,
    });
  }

  async sendNotification(to: string, subject: string, html: string): Promise<void> {
    await this.client.emails.send({
      from: this.from,
      to,
      subject,
      html,
    });
  }
}
