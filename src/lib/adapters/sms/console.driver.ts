import crypto from "node:crypto";
import type { SmsAdapter, SmsSendResult } from "./interface";

export interface DevSmsOutboxEntry {
  id: string;
  to: string;
  message: string;
  sentAt: string;
}

const globalSmsBox = globalThis as unknown as {
  __nodlyDevSmsOutbox?: DevSmsOutboxEntry[];
};

const devSmsOutbox = (globalSmsBox.__nodlyDevSmsOutbox ??= []);

export function getDevSmsOutbox(): DevSmsOutboxEntry[] {
  return [...devSmsOutbox].slice(0, 25);
}

export class ConsoleSmsDriver implements SmsAdapter {
  async sendSms(to: string, message: string): Promise<SmsSendResult> {
    const id = `sms_dev_${crypto.randomBytes(6).toString("hex")}`;
    devSmsOutbox.unshift({
      id,
      to,
      message,
      sentAt: new Date().toISOString(),
    });
    if (devSmsOutbox.length > 40) devSmsOutbox.pop();

    console.info(
      [
        "",
        "┌──────────────────────────────────────────────────────────────┐",
        "│ [NODLY SMS: CONSOLE DRIVER]",
        `│ To:      ${to}`,
        `│ Message: ${message}`,
        "└──────────────────────────────────────────────────────────────┘",
        "",
      ].join("\n")
    );
    return { providerId: id };
  }
}
