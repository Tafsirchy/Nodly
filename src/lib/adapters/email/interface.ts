export interface EmailAdapter {
  sendMagicLink(to: string, url: string, workspaceName: string): Promise<void>;
  sendNotification(to: string, subject: string, html: string): Promise<void>;
}
