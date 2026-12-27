import { getEnv } from "@/lib/env";
import { bdManualPaymentDriver } from "./bd-manual.driver";
import type { PaymentAdapter } from "./interface";
import { SandboxPaymentDriver } from "./sandbox.driver";
import { StripePaymentDriver } from "./stripe.driver";

let instance: PaymentAdapter | null = null;

export function getPaymentAdapter(): PaymentAdapter {
  if (instance) return instance;
  const driver = getEnv().PAYMENT_DRIVER;
  instance = driver === "live" ? new StripePaymentDriver() : new SandboxPaymentDriver();
  return instance;
}

export { bdManualPaymentDriver };
export type { CheckoutSessionResult, PaymentAdapter } from "./interface";
