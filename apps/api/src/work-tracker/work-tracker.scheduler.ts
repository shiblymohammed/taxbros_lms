import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { CLOSED_STATUSES } from './task-workflow';
import { TaskNotifierService } from './task-notifier.service';
import { WorkReportsService } from './reports/work-reports.service';

/** Stages where someone on the staff side has to act */
const WAITING_ON_REVIEW: TaskStatus[] = [
  TaskStatus.SUBMITTED,
  TaskStatus.STAFF_REVIEW,
  TaskStatus.STAFF_CORRECTION,
  TaskStatus.MANAGER_REVIEW,
];

export interface SchedulerRun {
  reminders: number;
  overdue: number;
  escalated: number;
  dailyReport: boolean;
}

/**
 * Background jobs for the work tracker, run on the API server every few minutes
 * (WORK_TRACKER_JOBS_MINUTES, default 5; BACKGROUND_JOBS=off disables them):
 * - the end-of-day report to managers and administrators (dailyReportTime, dailyReportDays)
 * - deadline reminders to student + reviewer, once per task
 * - overdue notice to reviewer + manager, once per task
 * - escalation of reviews/approvals waiting longer than the configured hours, once per stage
 *
 * Each task is "claimed" with a conditional update before notifying, so running several API
 * instances never sends the same message twice.
 */
@Injectable()
export class WorkTrackerScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('WorkTrackerJobs');
  private timer?: NodeJS.Timeout;
  private running = false;
  private readonly intervalMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly notifier: TaskNotifierService,
    private readonly reports: WorkReportsService,
    config: ConfigService
  ) {
    const minutes = Number(config.get('WORK_TRACKER_JOBS_MINUTES') ?? 5);
    this.intervalMs = Math.max(1, Number.isFinite(minutes) ? minutes : 5) * 60_000;
  }

  onModuleInit() {
    if (process.env.JEST_WORKER_ID || process.env.BACKGROUND_JOBS === 'off') return;
    this.timer = setInterval(() => void this.run().catch(() => undefined), this.intervalMs);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run(now: Date = new Date()): Promise<SchedulerRun> {
    if (this.running) return { reminders: 0, overdue: 0, escalated: 0, dailyReport: false };
    this.running = true;
    try {
      const values = await this.settings.values();
      const reminderHours = Number(values.deadlineReminderHours) || 24;
      const escalationHours = Number(values.reviewEscalationHours) || 48;
      const result = {
        reminders: await this.reminders(now, reminderHours),
        overdue: await this.overdue(now),
        escalated: await this.escalations(now, escalationHours),
        dailyReport: await this.reports.maybeSendDaily(now).catch((err) => {
          this.logger.error(`Daily report failed: ${(err as Error).message}`);
          return false;
        }),
      };
      if (result.reminders || result.overdue || result.escalated) {
        this.logger.log(
          `reminders=${result.reminders} overdue=${result.overdue} escalated=${result.escalated}`
        );
      }
      return result;
    } catch (err) {
      this.logger.error(`Work tracker jobs failed: ${(err as Error).message}`);
      throw err;
    } finally {
      this.running = false;
    }
  }

  private async reminders(now: Date, hours: number) {
    const ids = await this.prisma.workTask.findMany({
      where: {
        status: { notIn: CLOSED_STATUSES },
        dueReminderSentAt: null,
        dueAt: { gt: now, lte: new Date(now.getTime() + hours * 3_600_000) },
      },
      select: { id: true },
      take: 200,
    });
    return this.each(ids, { dueReminderSentAt: null }, { dueReminderSentAt: now }, (tx, id) =>
      this.notifier.deadlineReminder(tx, id)
    );
  }

  private async overdue(now: Date) {
    const ids = await this.prisma.workTask.findMany({
      where: { status: { notIn: CLOSED_STATUSES }, overdueNotifiedAt: null, dueAt: { lt: now } },
      select: { id: true },
      take: 200,
    });
    return this.each(ids, { overdueNotifiedAt: null }, { overdueNotifiedAt: now }, (tx, id) =>
      this.notifier.overdue(tx, id)
    );
  }

  private async escalations(now: Date, hours: number) {
    const cutoff = new Date(now.getTime() - hours * 3_600_000);
    const ids = await this.prisma.workTask.findMany({
      where: {
        status: { in: WAITING_ON_REVIEW },
        escalatedAt: null,
        // The current stage started before the cutoff: no status change or reassignment since
        createdAt: { lt: cutoff },
        events: {
          none: {
            createdAt: { gte: cutoff },
            OR: [{ toStatus: { not: null } }, { action: 'REASSIGNED' }],
          },
        },
      },
      select: { id: true },
      take: 200,
    });
    return this.each(ids, { escalatedAt: null }, { escalatedAt: now }, (tx, id) =>
      this.notifier.escalate(tx, id, hours)
    );
  }

  /** Claim each task (conditional update) and notify in the same transaction */
  private async each(
    ids: { id: string }[],
    unclaimed: Prisma.WorkTaskWhereInput,
    claim: Prisma.WorkTaskUpdateManyMutationInput,
    notify: (tx: Prisma.TransactionClient, id: string) => Promise<void>
  ): Promise<number> {
    let done = 0;
    for (const { id } of ids) {
      try {
        const claimed = await this.prisma.$transaction(async (tx) => {
          const res = await tx.workTask.updateMany({ where: { id, ...unclaimed }, data: claim });
          if (res.count === 0) return false;
          await notify(tx, id);
          return true;
        });
        if (claimed) done++;
      } catch (err) {
        this.logger.warn(`Job for task ${id} failed: ${(err as Error).message}`);
      }
    }
    return done;
  }
}
