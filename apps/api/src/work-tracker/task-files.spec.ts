import { TaskFileKind, TaskStatus } from '@prisma/client';
import { cleanFileName, uploadableKinds } from './task-files.service';

describe('work tracker files', () => {
  it('lets the student add work only while it is with them', () => {
    expect(uploadableKinds(['STUDENT'], TaskStatus.IN_PROGRESS)).toEqual([TaskFileKind.SUBMISSION]);
    expect(uploadableKinds(['STUDENT'], TaskStatus.STUDENT_CORRECTION)).toEqual([
      TaskFileKind.SUBMISSION,
    ]);
    expect(uploadableKinds(['STUDENT'], TaskStatus.SUBMITTED)).toEqual([]);
    expect(uploadableKinds(['STUDENT'], TaskStatus.MANAGER_REVIEW)).toEqual([]);
  });

  it('lets the reviewer add corrected files during review, and references/working files any time the task is open', () => {
    expect(uploadableKinds(['REVIEWER'], TaskStatus.STAFF_REVIEW)).toEqual([
      TaskFileKind.REFERENCE,
      TaskFileKind.WORKING,
      TaskFileKind.CORRECTED,
    ]);
    expect(uploadableKinds(['REVIEWER'], TaskStatus.IN_PROGRESS)).toEqual([
      TaskFileKind.REFERENCE,
      TaskFileKind.WORKING,
    ]);
    expect(uploadableKinds(['REVIEWER'], TaskStatus.MANAGER_REVIEW)).toEqual([
      TaskFileKind.REFERENCE,
      TaskFileKind.WORKING,
    ]);
  });

  it('lets the manager add corrected files only at manager review', () => {
    expect(uploadableKinds(['MANAGER'], TaskStatus.MANAGER_REVIEW)).toEqual([
      TaskFileKind.CORRECTED,
    ]);
    expect(uploadableKinds(['MANAGER'], TaskStatus.STAFF_REVIEW)).toEqual([]);
  });

  it('allows nothing on closed tasks', () => {
    for (const s of [TaskStatus.COMPLETED, TaskStatus.CANCELLED, TaskStatus.APPROVED]) {
      expect(uploadableKinds(['STUDENT', 'REVIEWER', 'MANAGER', 'ASSIGNER'], s)).toEqual([]);
    }
  });

  it('cleans uploaded file names', () => {
    expect(cleanFileName('../../etc/GST working.xlsx')).toBe('GST working.xlsx');
    expect(cleanFileName('C:\\Users\\a\\bank "rec".pdf')).toBe('bank rec.pdf');
    expect(cleanFileName('a\u0000b.pdf')).toBe('ab.pdf');
    expect(cleanFileName('')).toBe('file');
    const long = cleanFileName(`${'x'.repeat(300)}.xlsx`);
    expect(long.length).toBe(150);
    expect(long.endsWith('.xlsx')).toBe(true);
  });
});
