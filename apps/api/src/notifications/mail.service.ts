import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface OutgoingEmail {
  to: string;
  toName?: string | null;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends one email. Drivers (MAIL_DRIVER):
 * - "resend": Resend HTTP API (RESEND_API_KEY, MAIL_FROM e.g. "Acharya Work Tracker <work@yourdomain>").
 *   The default when RESEND_API_KEY is set.
 * - "log": writes the recipient and subject to the log instead of sending (development default).
 * - "off": drops emails.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  readonly driver: 'resend' | 'log' | 'off';
  private readonly apiKey?: string;
  private readonly from: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('RESEND_API_KEY') || undefined;
    const d = config.get<string>('MAIL_DRIVER');
    this.driver = d === 'resend' || d === 'log' || d === 'off' ? d : this.apiKey ? 'resend' : 'log';
    this.from = config.get<string>('MAIL_FROM') || 'Acharya Work Tracker <onboarding@resend.dev>';
    if (this.driver === 'resend' && !this.apiKey) {
      throw new Error('MAIL_DRIVER=resend needs RESEND_API_KEY');
    }
  }

  /** Throws on failure so the outbox can retry */
  async send(mail: OutgoingEmail): Promise<void> {
    if (this.driver === 'off') return;
    if (this.driver === 'log') {
      this.logger.log(`[email not sent: MAIL_DRIVER=log] to=${mail.to} subject="${mail.subject}"`);
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: [mail.toName ? `${mail.toName.replace(/[<>",]/g, '')} <${mail.to}>` : mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 300);
      throw new Error(`Resend ${res.status}: ${body}`);
    }
  }
}
