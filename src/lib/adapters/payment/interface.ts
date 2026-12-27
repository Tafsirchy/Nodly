export interface CheckoutSessionResult {
  checkoutUrl: string;
  sessionId?: string;
}

export interface PaymentAdapter {
  createCheckoutSession(
    invoiceId: string,
    amount: number,
    currency: string
  ): Promise<CheckoutSessionResult>;
  verifyWebhookSignature(payload: string, signature: string): Promise<boolean>;
}
