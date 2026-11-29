import nodemailer from 'nodemailer';
import { IEmailProvider } from '../../domain/ports/IEmailProvider';
import { EmailMessage } from '../../domain/value-objects/EmailMessage.vo';

export interface NodemailerConfig {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  from?: string;
}

export class NodemailerAdapter implements IEmailProvider {
  private transporter: nodemailer.Transporter;
  private defaultFrom: string;

  constructor(config: NodemailerConfig) {
    this.defaultFrom = config.from || 'VibeGrid System <no-reply@vibegrid.com>';
    
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      auth: config.user && config.pass ? { user: config.user, pass: config.pass } : undefined,
    });
  }

  private redactEmail(email: string): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***';
    const name = parts[0];
    const maskedName = name.length <= 2 ? '*'.repeat(name.length) : `${name[0]}***${name[name.length - 1]}`;
    return `${maskedName}@${parts[1]}`;
  }

  public async send(message: EmailMessage): Promise<void> {
    const redactedRecipient = this.redactEmail(message.to);
    try {
      await this.transporter.sendMail({
        from: message.from || this.defaultFrom,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
      console.log(`[NodemailerAdapter] Email sent to ${redactedRecipient} | Subject: ${message.subject}`);
    } catch (err: any) {
      console.error(`[NodemailerAdapter] Error sending email to ${redactedRecipient}:`, err?.message || err);
      throw new Error(`Email provider delivery failed: ${err?.message || err}`);
    }
  }
}
