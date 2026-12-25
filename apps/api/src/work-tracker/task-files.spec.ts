import { TaskFileKind, TaskStatus } from '@prisma/client';
import { cleanFileName, matchesFileSignature, uploadableKinds } from './task-files.service';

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

  it('validates file magic bytes against the claimed extension', () => {
    expect(matchesFileSignature('.pdf', Buffer.from('%PDF-1.7\n...'))).toBe(true);
    expect(matchesFileSignature('.pdf', Buffer.from('<script>alert(1)</script>'))).toBe(false);
    expect(matchesFileSignature('.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(matchesFileSignature('.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(matchesFileSignature('.xlsx', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14]))).toBe(true);
    expect(matchesFileSignature('.xlsx', Buffer.from('MZ\x90\x00not-a-zip'))).toBe(false);
    expect(matchesFileSignature('.xls', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe(true);
    expect(matchesFileSignature('.csv', Buffer.from('name,amount\nGST,100\n'))).toBe(true);
    expect(matchesFileSignature('.txt', Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02]))).toBe(false);
    expect(matchesFileSignature('.csv', Buffer.from([0x41, 0x00, 0x42]))).toBe(false);
  });
});
