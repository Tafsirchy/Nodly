import { getEnv } from "@/lib/env";
import type { SmsAdapter, SmsSendResult } from "./interface";

/**
 * Global SMS driver via Twilio REST API (zero extra SDK dependency).
 */
export class TwilioSmsDriver implements SmsAdapter {
  private sid: string;
  private token: string;
  private from: string;

  constructor() {
    const env = getEnv();
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
      throw new Error(
        "SMS_DRIVER=twilio requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER"
      );
    }
    this.sid = env.TWILIO_ACCOUNT_SID;
    this.token = env.TWILIO_AUTH_TOKEN;
    this.from = env.TWILIO_FROM_NUMBER;
  }

  async sendSms(to: string, message: string): Promise<SmsSendResult> {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.sid}/Messages.json`;
    const auth = Buffer.from(`${this.sid}:${this.token}`).toString("base64");
    const body = new URLSearchParams({
      To: to,
      From: this.from,
      Body: message,
    });

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Twilio SMS failed (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await res.json().catch(() => ({}))) as { sid?: string };
    return { providerId: data.sid };
  }
}
