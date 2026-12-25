import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { TaskFileKind, TaskStatus, UserRole, type TaskFile, type WorkTask } from '@prisma/client';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { isAdminRole } from '../auth/role-helpers';
import { FileStorageService } from './storage/file-storage.service';
import {
  REVIEW_QUEUE,
  STUDENT_QUEUE,
  actorsFor,
  visibleTasksWhere,
  type TrackerUser,
} from './task-access';
import { CLOSED_STATUSES, type TaskActor } from './task-workflow';

export const MAX_TASK_FILE_BYTES = 25 * 1024 * 1024;
const MAX_FILES_PER_TASK = 100;

/** Accounting work: spreadsheets, PDFs, documents and scans */
export const ALLOWED_EXTENSIONS = [
  '.xlsx',
  '.xls',
  '.xlsm',
  '.csv',
  '.ods',
  '.pdf',
  '.doc',
  '.docx',
  '.odt',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
];

/** Events after which a file of this kind can no longer be removed (it has been handed on) */
const LOCKED_BY: Record<TaskFileKind, string[]> = {
  REFERENCE: [],
  WORKING: [],
  SUBMISSION: ['SUBMIT'],
  CORRECTED: [
    'FORWARD',
    'RETURN_TO_STUDENT',
    'APPROVE',
    'RETURN_TO_STAFF',
    'REQUEST_STUDENT_CORRECTION',
  ],
};

const KIND_LABEL: Record<TaskFileKind, string> = {
  REFERENCE: 'Reference',
  WORKING: 'Working file',
  SUBMISSION: 'Submission',
  CORRECTED: 'Corrected file',
};

/** Which kinds of file this user may add to the task right now */
export function uploadableKinds(actors: TaskActor[], status: TaskStatus): TaskFileKind[] {
  if (CLOSED_STATUSES.includes(status)) return [];
  const kinds: TaskFileKind[] = [];
  if (actors.includes('ASSIGNER') || actors.includes('REVIEWER')) {
    kinds.push(TaskFileKind.REFERENCE, TaskFileKind.WORKING);
  }
  if (actors.includes('STUDENT') && STUDENT_QUEUE.includes(status))
    kinds.push(TaskFileKind.SUBMISSION);
  if (
    (actors.includes('REVIEWER') && REVIEW_QUEUE.includes(status)) ||
    (actors.includes('MANAGER') && status === TaskStatus.MANAGER_REVIEW)
  ) {
    kinds.push(TaskFileKind.CORRECTED);
  }
  return kinds;
}

/** "../../GST working (final).xlsx" -> "GST working (final).xlsx" */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '').trim();
  if (!cleaned) return 'file';
  if (cleaned.length <= 150) return cleaned;
  const ext = extname(cleaned);
  return cleaned.slice(0, 150 - ext.length) + ext;
}

const startsWithBytes = (buf: Buffer, sig: number[]) =>
  buf.length >= sig.length && sig.every((b, i) => buf[i] === b);

/**
 * Verify that the file's leading magic bytes match its claimed extension, preventing
 * disguised scripts or executables from being uploaded as PDFs/spreadsheets/images.
 */
export function matchesFileSignature(ext: string, buf: Buffer): boolean {
  if (!buf || buf.length === 0) return false;
  switch (ext) {
    case '.pdf':
      return startsWithBytes(buf, [0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    case '.png':
      return startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case '.jpg':
    case '.jpeg':
      return startsWithBytes(buf, [0xff, 0xd8, 0xff]);
    case '.xlsx':
    case '.xlsm':
    case '.docx':
    case '.ods':
    case '.odt':
      // OOXML / OpenDocument are ZIP containers (PK\x03\x04 or empty archive PK\x05\x06)
      return (
        startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04]) ||
        startsWithBytes(buf, [0x50, 0x4b, 0x05, 0x06])
      );
    case '.xls':
    case '.doc':
      // Legacy MS Office OLE2 Compound File Binary (or OOXML ZIP saved with .xls/.doc)
      return (
        startsWithBytes(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) ||
        startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04])
      );
    case '.csv':
    case '.txt': {
      // Plain text: reject NUL bytes in the first 4 KB and common binary executable headers
      const sample = buf.subarray(0, Math.min(buf.length, 4096));
      if (sample.includes(0x00)) return false;
      if (startsWithBytes(buf, [0x4d, 0x5a]) || startsWithBytes(buf, [0x7f, 0x45, 0x4c, 0x46])) {
        return false;
      }
      return true;
    }
    default:
      return false;
  }
}

/** Original, corrected and reference files for a task, with version history */
@Injectable()
export class TaskFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService
  ) {}

  async upload(user: TrackerUser, taskId: string, kind: TaskFileKind, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose a file to upload');
    if (file.size > MAX_TASK_FILE_BYTES)
      throw new PayloadTooLargeException('Files can be up to 25 MB');
    if (file.size === 0) throw new BadRequestException('The file is empty');

    const fileName = cleanFileName(Buffer.from(file.originalname, 'latin1').toString('utf8'));
    const ext = extname(fileName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      throw new BadRequestException(
        `This file type isn't allowed. Use: ${ALLOWED_EXTENSIONS.join(', ')}`
      );
    }
    if (!matchesFileSignature(ext, file.buffer)) {
      throw new BadRequestException(
        `File content does not match its ${ext} extension`
      );
    }

    const task = await this.visibleTask(user, taskId);
    const actors = actorsFor(user, task);
    if (!uploadableKinds(actors, task.status).includes(kind)) {
      throw new ForbiddenException(
        `You can't add a ${KIND_LABEL[kind].toLowerCase()} to this task right now`
      );
    }
    const count = await this.prisma.taskFile.count({ where: { taskId } });
    if (count >= MAX_FILES_PER_TASK)
      throw new BadRequestException('This task already has the maximum number of files');

    const storageKey = `work-tasks/${taskId}/${randomUUID()}${ext}`;
    await this.storage.put(storageKey, file.buffer, file.mimetype || 'application/octet-stream');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const last = await tx.taskFile.findFirst({
          where: { taskId, kind },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const version = (last?.version ?? 0) + 1;
        const saved = await tx.taskFile.create({
          data: {
            taskId,
            kind,
            version,
            storageKey,
            fileName,
            mimeType: file.mimetype || 'application/octet-stream',
            size: file.size,
            uploadedByUserId: user.userId,
            uploadedByRole: user.role as UserRole,
          },
        });
        await tx.taskEvent.create({
          data: {
            taskId,
            actorUserId: user.userId,
            actorRole: user.role as UserRole,
            action: 'FILE_UPLOADED',
            note: `${KIND_LABEL[kind]} v${version}: ${fileName}`,
          },
        });
        return saved;
      });
    } catch (err) {
      await this.storage.delete(storageKey).catch(() => undefined);
      throw err;
    }
  }

  async download(user: TrackerUser, taskId: string, fileId: string) {
    await this.visibleTask(user, taskId);
    const file = await this.prisma.taskFile.findFirst({ where: { id: fileId, taskId } });
    if (!file) throw new NotFoundException('File not found');
    const obj = await this.storage.get(file.storageKey);
    return {
      ...obj,
      fileName: file.fileName,
      mimeType: file.mimeType,
      size: obj.size ?? file.size,
    };
  }

  async remove(user: TrackerUser, taskId: string, fileId: string) {
    const task = await this.visibleTask(user, taskId);
    const file = await this.prisma.taskFile.findFirst({ where: { id: fileId, taskId } });
    if (!file) throw new NotFoundException('File not found');
    const [deletable] = await this.deletableIds(user, task, [file]);
    if (!deletable) {
      throw new ForbiddenException(
        'This file has already been handed on, so it stays in the history'
      );
    }
    await this.prisma.$transaction([
      this.prisma.taskFile.delete({ where: { id: file.id } }),
      this.prisma.taskEvent.create({
        data: {
          taskId,
          actorUserId: user.userId,
          actorRole: user.role as UserRole,
          action: 'FILE_REMOVED',
          note: `${KIND_LABEL[file.kind]} v${file.version}: ${file.fileName}`,
        },
      }),
    ]);
    await this.storage.delete(file.storageKey).catch(() => undefined);
    return { id: file.id };
  }

  /** Files the user may still remove: their own, not yet handed on, while the task is open */
  async deletableIds(
    user: TrackerUser,
    task: Pick<WorkTask, 'id' | 'status'>,
    files: Pick<TaskFile, 'id' | 'kind' | 'uploadedByUserId' | 'createdAt'>[]
  ): Promise<string[]> {
    if (CLOSED_STATUSES.includes(task.status)) return [];
    const events = await this.prisma.taskEvent.findMany({
      where: { taskId: task.id, action: { in: [...new Set(Object.values(LOCKED_BY).flat())] } },
      select: { action: true, createdAt: true },
    });
    return files
      .filter((f) => f.uploadedByUserId === user.userId || isAdminRole(user.role))
      .filter(
        (f) =>
          !events.some((e) => LOCKED_BY[f.kind].includes(e.action) && e.createdAt > f.createdAt)
      )
      .map((f) => f.id);
  }

  private async visibleTask(user: TrackerUser, taskId: string) {
    const task = await this.prisma.workTask.findFirst({
      where: { AND: [{ id: taskId }, visibleTasksWhere(user)] },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }
}
