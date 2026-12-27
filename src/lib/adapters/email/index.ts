import { getEnv } from "@/lib/env";
import { ConsoleEmailDriver } from "./console.driver";
import type { EmailAdapter } from "./interface";
import { ResendEmailDriver } from "./resend.driver";

let instance: EmailAdapter | null = null;

export function getEmailAdapter(): EmailAdapter {
  if (instance) return instance;
  const driver = getEnv().EMAIL_DRIVER;
  instance = driver === "resend" ? new ResendEmailDriver() : new ConsoleEmailDriver();
  return instance;
}

export type { EmailAdapter } from "./interface";
