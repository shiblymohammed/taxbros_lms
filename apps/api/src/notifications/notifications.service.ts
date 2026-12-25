import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailStatus, Prisma, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { MailService } from './mail.service';

type Tx = Prisma.TransactionClient | PrismaService;

export interface Recipient {
  userId: string;
  email: string;
  name: string | null;
  status?: UserStatus | string;
}

export interface NotificationMessage {
  type: string;
  title: string;
  body: string;
  /** In-app path, e.g. /student/tasks/123 */
  link?: string | null;
  taskId?: string | null;
  email?: { subject: string; html: string; text: string } | null;
}

/** Retry delays after a failed send, in minutes; then the email is marked FAILED */
const BACKOFF_MINUTES = [1, 5, 15, 60, 180];
const WORKER_INTERVAL_MS = 30_000;
const STUCK_SENDING_MINUTES = 10;

/**
 * In-app notifications plus an email outbox.
 * notify() writes both inside the caller's transaction, so a notification exists exactly when the
 * change that caused it was saved. A background worker on the API server sends queued emails, with
 * retries, so nothing depends on someone keeping a browser open.
 */
@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Notifications');
  private timer?: NodeJS.Timeout;
  private flushing = false;
  readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly mail: MailService,
    config: ConfigService
  ) {
    const fromCors = (config.get<string>('CORS_ORIGIN') || '').split(',')[0]?.trim();
    this.appUrl = (config.get<string>('APP_URL') || fromCors || 'http://localhost:3000').replace(
      /\/+$/,
      ''
    );
  }

  onModuleInit() {
    if (process.env.JEST_WORKER_ID || process.env.BACKGROUND_JOBS === 'off') return;
    this.timer = setInterval(() => void this.flushOutbox(), WORKER_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async emailsOn(): Promise<boolean> {
    try {
      const values = await this.settings.values();
      return values.workEmails !== 'off';
    } catch {
      return true;
    }
  }

  /** Batch-create notifications and queued emails in 2 queries instead of 2*N */
  async notifyMany(
    tx: Tx,
    entries: Array<{ recipient: Recipient; msg: NotificationMessage }>,
    emailsOn: boolean
  ): Promise<number> {
    const notifications: Prisma.NotificationCreateManyInput[] = [];
    const emails: Prisma.EmailOutboxCreateManyInput[] = [];

    for (const { recipient: r, msg } of entries) {
      if (!r || (r.status && r.status === UserStatus.INACTIVE)) continue;
      notifications.push({
        userId: r.userId,
        type: msg.type,
        title: msg.title.slice(0, 200),
        body: msg.body.slice(0, 1000),
        link: msg.link ?? null,
        taskId: msg.taskId ?? null,
      });
      if (emailsOn && msg.email && r.email) {
        emails.push({
          toEmail: r.email,
          toName: r.name,
          subject: msg.email.subject.slice(0, 250),
          html: msg.email.html,
          text: msg.email.text,
        });
      }
    }

    if (notifications.length > 0) {
      await tx.notification.createMany({ data: notifications });
    }
    if (emails.length > 0) {
      await tx.emailOutbox.createMany({ data: emails });
    }
    return notifications.length;
  }

  /** Create notifications (and queued emails) for each recipient, deduplicated by user */
  async notify(
    tx: Tx,
    recipients: Recipient[],
    msg: NotificationMessage,
    emailsOn: boolean
  ): Promise<number> {
    const seen = new Set<string>();
    let count = 0;
    for (const r of recipients) {
      if (!r || seen.has(r.userId)) continue;
      seen.add(r.userId);
      if (r.status && r.status === UserStatus.INACTIVE) continue;
      await tx.notification.create({
        data: {
          userId: r.userId,
          type: msg.type,
          title: msg.title.slice(0, 200),
          body: msg.body.slice(0, 1000),
          link: msg.link ?? null,
          taskId: msg.taskId ?? null,
        },
      });
      if (emailsOn && msg.email && r.email) {
        await tx.emailOutbox.create({
          data: {
            toEmail: r.email,
            toName: r.name,
            subject: msg.email.subject.slice(0, 250),
            html: msg.email.html,
            text: msg.email.text,
          },
        });
      }
      count++;
    }
    return count;
  }

  // ---------------------------------------------------------------- the bell

  async list(userId: string, unreadOnly: boolean, limit = 30) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, ...(unreadOnly && { readAt: null }) },
        orderBy: { createdAt: 'desc' },
        take: Math.min(Math.max(limit, 1), 100),
      }),
      this.unreadCount(userId),
    ]);
    return { items, unread };
  }

  unreadCount(userId: string) {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id: string) {
    const res = await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    if (res.count === 0) {
      const exists = await this.prisma.notification.count({ where: { id, userId } });
      if (!exists) throw new NotFoundException('Notification not found');
    }
    return { unread: await this.unreadCount(userId) };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { unread: 0 };
  }

  // ---------------------------------------------------------------- outbox worker

  /** Send due emails. Safe with several API instances: each row is claimed before sending. */
  async flushOutbox(batch = 25): Promise<{ sent: number; failed: number }> {
    if (this.flushing) return { sent: 0, failed: 0 };
    this.flushing = true;
    let sent = 0;
    let failed = 0;
    try {
      const now = new Date();
      // Rows left in SENDING by a crashed worker go back to the queue
      await this.prisma.emailOutbox.updateMany({
        where: {
          status: EmailStatus.SENDING,
          updatedAt: { lt: new Date(now.getTime() - STUCK_SENDING_MINUTES * 60_000) },
        },
        data: { status: EmailStatus.PENDING },
      });
      const due = await this.prisma.emailOutbox.findMany({
        where: { status: EmailStatus.PENDING, nextAttemptAt: { lte: now } },
        orderBy: { createdAt: 'asc' },
        take: batch,
      });
      for (const row of due) {
        const claimed = await this.prisma.emailOutbox.updateMany({
          where: { id: row.id, status: EmailStatus.PENDING },
          data: { status: EmailStatus.SENDING },
        });
        if (claimed.count === 0) continue;
        try {
          await this.mail.send({
            to: row.toEmail,
            toName: row.toName,
            subject: row.subject,
            html: row.html,
            text: row.text,
          });
          await this.prisma.emailOutbox.update({
            where: { id: row.id },
            data: {
              status: EmailStatus.SENT,
              sentAt: new Date(),
              attempts: row.attempts + 1,
              lastError: null,
            },
          });
          sent++;
        } catch (err) {
          const attempts = row.attempts + 1;
          const giveUp = attempts > BACKOFF_MINUTES.length;
          await this.prisma.emailOutbox.update({
            where: { id: row.id },
            data: {
              status: giveUp ? EmailStatus.FAILED : EmailStatus.PENDING,
              attempts,
              lastError: String((err as Error)?.message ?? err).slice(0, 500),
              nextAttemptAt: new Date(Date.now() + (BACKOFF_MINUTES[attempts - 1] ?? 0) * 60_000),
            },
          });
          failed++;
          this.logger.warn(
            `Email ${row.id} failed (attempt ${attempts}${giveUp ? ', giving up' : ''})`
          );
        }
      }
    } catch (err) {
      this.logger.error(`Outbox flush failed: ${(err as Error).message}`);
    } finally {
      this.flushing = false;
    }
    return { sent, failed };
  }

  async outboxStats() {
    const rows = await this.prisma.emailOutbox.groupBy({ by: ['status'], _count: { _all: true } });
    return Object.fromEntries(rows.map((r) => [r.status, r._count._all]));
  }
}
