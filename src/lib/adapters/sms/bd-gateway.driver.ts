import { getEnv } from "@/lib/env";
import type { SmsAdapter, SmsSendResult } from "./interface";

/**
 * Bangladesh Local SMS Gateway driver (compatible with BulkSMSBD, SSL Wireless, Alpha SMS, etc.)
 * Driven purely by BD_SMS_API_URL, BD_SMS_API_KEY, and BD_SMS_SENDER_ID.
 */
export class BdGatewaySmsDriver implements SmsAdapter {
  private apiUrl: string;
  private apiKey: string;
  private senderId: string;

  constructor() {
    const env = getEnv();
    if (!env.BD_SMS_API_URL || !env.BD_SMS_API_KEY || !env.BD_SMS_SENDER_ID) {
      throw new Error(
        "SMS_DRIVER=bd_gateway requires BD_SMS_API_URL, BD_SMS_API_KEY, and BD_SMS_SENDER_ID"
      );
    }
    this.apiUrl = env.BD_SMS_API_URL;
    this.apiKey = env.BD_SMS_API_KEY;
    this.senderId = env.BD_SMS_SENDER_ID;
  }

  async sendSms(to: string, message: string): Promise<SmsSendResult> {
    const normalizedPhone = to.replace(/[^\d+]/g, "");
    const res = await fetch(this.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: this.apiKey,
        senderid: this.senderId,
        number: normalizedPhone,
        message,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`BD SMS Gateway failed (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await res.json().catch(() => ({}))) as { message_id?: string; id?: string };
    return { providerId: data.message_id ?? data.id };
  }
}
