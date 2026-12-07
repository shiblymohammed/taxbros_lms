import { describe, expect, it } from 'vitest';
import { band, presetRange, studentsCsv, type StudentRow } from './attendance-insights';

describe('attendance records helpers', () => {
  it('colours attendance: red below 75%, amber below 85%', () => {
    expect(band(null)).toBe('none');
    expect(band(74.9)).toBe('risk');
    expect(band(75)).toBe('watch');
    expect(band(85)).toBe('ok');
  });

  it('builds the quick date ranges ending today', () => {
    // 2026-12-05 is a Saturday: the week starts on Monday 2026-11-30
    expect(presetRange('week', '2026-12-05')).toEqual({ from: '2026-11-30', to: '2026-12-05' });
    expect(presetRange('month', '2026-12-05')).toEqual({ from: '2026-12-01', to: '2026-12-05' });
    expect(presetRange('30', '2026-12-05')).toEqual({ from: '2026-11-06', to: '2026-12-05' });
  });

  it('exports CSV with quoted cells where needed', () => {
    const row = {
      studentId: 's1',
      name: 'Nair, Anu',
      admissionId: 'A1',
      classes: ['GST A'],
      present: 2,
      late: 1,
      absent: 1,
      marked: 4,
      percent: 75,
      recent: [],
      absentStreak: false,
    } satisfies StudentRow;
    const csv = studentsCsv({ from: '2026-12-01', to: '2026-12-05' }, [row]);
    expect(csv.split('\n').at(-1)).toBe('"Nair, Anu",A1,GST A,2,1,1,4,75,');
  });
});
