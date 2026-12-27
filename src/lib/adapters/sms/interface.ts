export interface SmsSendResult {
  providerId?: string;
}

export interface SmsAdapter {
  sendSms(to: string, message: string): Promise<SmsSendResult>;
}
