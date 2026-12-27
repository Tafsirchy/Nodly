import { getEnv } from "@/lib/env";
import { BdGatewaySmsDriver } from "./bd-gateway.driver";
import { ConsoleSmsDriver } from "./console.driver";
import type { SmsAdapter } from "./interface";
import { TwilioSmsDriver } from "./twilio.driver";

let instance: SmsAdapter | null = null;

export function getSmsAdapter(): SmsAdapter {
  if (instance) return instance;
  const driver = getEnv().SMS_DRIVER;
  if (driver === "twilio") {
    instance = new TwilioSmsDriver();
  } else if (driver === "bd_gateway") {
    instance = new BdGatewaySmsDriver();
  } else {
    instance = new ConsoleSmsDriver();
  }
  return instance;
}

export type { SmsAdapter, SmsSendResult } from "./interface";
