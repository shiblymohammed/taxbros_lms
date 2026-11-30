import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { actorsFor, visibleTasksWhere, type TrackerUser } from './task-access';
import { CLOSED_STATUSES } from './task-workflow';

type Tx = Prisma.TransactionClient | PrismaService;

export const minutesBetween = (from: Date, to: Date) =>
  Math.max(0, Math.round((to.getTime() - from.getTime()) / 60000));

/** Comments and time tracking on tasks */
@Injectable()
export class TaskActivityService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- comments

  async addComment(user: TrackerUser, taskId: string, body: string) {
    const task = await this.partyTask(user, taskId);
    const text = body.trim();
    if (!text) throw new BadRequestException('Write a comment first');
    return this.prisma.taskComment.create({
      data: {
        taskId: task.id,
        authorUserId: user.userId,
        authorRole: user.role as UserRole,
        body: text,
      },
    });
  }

  // ---------------------------------------------------------------- timers

  /** Start timing this task; any other running timer of this user stops (one task at a time) */
  async startTimer(user: TrackerUser, taskId: string) {
    const task = await this.partyTask(user, taskId);
    if (CLOSED_STATUSES.includes(task.status)) throw new BadRequestException('This task is closed');
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      await this.stopRunning(tx, user.userId, now);
      return tx.timeLog.create({
        data: { taskId, userId: user.userId, role: user.role as UserRole, startedAt: now },
      });
    });
  }

  async stopTimer(user: TrackerUser, taskId: string) {
    await this.partyTask(user, taskId);
    const stopped = await this.stopRunning(this.prisma, user.userId, new Date(), taskId);
    if (stopped === 0) throw new BadRequestException('No timer is running on this task');
    return { stopped };
  }

  /** Stop this user's running timers (on one task, or all). Returns how many were stopped. */
  async stopRunning(tx: Tx, userId: string, now: Date, taskId?: string): Promise<number> {
    const running = await tx.timeLog.findMany({
      where: { userId, endedAt: null, ...(taskId && { taskId }) },
    });
    for (const log of running) {
      await tx.timeLog.update({
        where: { id: log.id },
        data: { endedAt: now, minutes: minutesBetween(log.startedAt, now) },
      });
    }
    return running.length;
  }

  /** Minutes this user logged on the task since a moment (for review time) */
  async minutesSince(tx: Tx, userId: string, taskId: string, since: Date | null): Promise<number> {
    const logs = await tx.timeLog.findMany({
      where: {
        userId,
        taskId,
        endedAt: { not: null },
        ...(since && { startedAt: { gte: since } }),
      },
      select: { minutes: true },
    });
    return logs.reduce((sum, l) => sum + (l.minutes ?? 0), 0);
  }

  /** Time summary shown on the task page */
  async timeSummary(user: TrackerUser, taskId: string) {
    const logs = await this.prisma.timeLog.findMany({
      where: { taskId },
      select: { userId: true, role: true, startedAt: true, endedAt: true, minutes: true },
    });
    const now = new Date();
    const mins = (l: (typeof logs)[number]) =>
      l.minutes ?? minutesBetween(l.startedAt, l.endedAt ?? now);
    const running = logs.find((l) => l.userId === user.userId && !l.endedAt);
    return {
      runningSince: running?.startedAt ?? null,
      myMinutes: logs.filter((l) => l.userId === user.userId).reduce((s, l) => s + mins(l), 0),
      studentMinutes: logs
        .filter((l) => l.role === UserRole.STUDENT)
        .reduce((s, l) => s + mins(l), 0),
      reviewMinutes: logs
        .filter((l) => l.role !== UserRole.STUDENT)
        .reduce((s, l) => s + mins(l), 0),
    };
  }

  /** A task the user takes part in (any hat), not just one they can see */
  private async partyTask(user: TrackerUser, taskId: string) {
    const task = await this.prisma.workTask.findFirst({
      where: { AND: [{ id: taskId }, visibleTasksWhere(user)] },
    });
    if (!task) throw new NotFoundException('Task not found');
    if (actorsFor(user, task).length === 0)
      throw new ForbiddenException("You aren't part of this task");
    return task;
  }
}
