import { describe, expect, it } from 'vitest';
import { judgeWeek } from './weekStatus';

// T5 7.2절 예시: 월·화·목·토 배정, 월·화 완료, 오늘 목요일(10월 1일)
const ASSIGNED = [1, 2, 4, 6] as const;
const COMPLETED = ['2026-09-28', '2026-09-29'];

describe('주간 완료 현황 (T5 7.2절)', () => {
  it('예시 데이터: 2/4 완료, 월·화 완료, 목 오늘, 토 예정, 나머지 휴식', () => {
    const week = judgeWeek('2026-10-01', '2026-10-01', ASSIGNED, COMPLETED);
    expect(week.days.map((d) => d.status)).toEqual([
      'completed',
      'completed',
      'rest',
      'today',
      'rest',
      'planned',
      'rest',
    ]);
    expect(week).toMatchObject({ assignedCount: 4, completedCount: 2, sessionCount: 2 });
  });

  it('오늘이 금요일이고 목요일을 하지 않았으면 목요일은 놓침', () => {
    const week = judgeWeek('2026-10-02', '2026-10-02', ASSIGNED, COMPLETED);
    expect(week.days[3]?.status).toBe('missed');
    expect(week.days[4]?.status).toBe('rest');
  });

  it('지난 주 미완료 배정 요일은 놓침이 아니라 빈 상태', () => {
    const week = judgeWeek('2026-09-21', '2026-10-01', ASSIGNED, ['2026-09-22']);
    expect(week.days.map((d) => d.status)).toEqual([
      'none',
      'completed',
      'rest',
      'none',
      'rest',
      'none',
      'rest',
    ]);
    expect(week).toMatchObject({ assignedCount: 4, completedCount: 1 });
  });

  it('다음 주는 배정 있는 날을 모두 예정으로', () => {
    const week = judgeWeek('2026-10-05', '2026-10-01', ASSIGNED, []);
    expect(week.days.filter((d) => d.assigned).map((d) => d.status)).toEqual([
      'planned',
      'planned',
      'planned',
      'planned',
    ]);
  });

  it('휴식일 운동은 완료로 보이지만 분자에 넣지 않고, 세션 수에는 센다', () => {
    const week = judgeWeek('2026-10-01', '2026-10-01', ASSIGNED, [
      '2026-09-28',
      '2026-09-30',
      '2026-09-30',
    ]);
    expect(week.days[2]?.status).toBe('completed');
    expect(week).toMatchObject({ assignedCount: 4, completedCount: 1, sessionCount: 3 });
  });

  it('배정이 없으면 분모 0, 세션 수만 센다', () => {
    const week = judgeWeek('2026-10-01', '2026-10-01', [], ['2026-09-29']);
    expect(week).toMatchObject({ assignedCount: 0, completedCount: 0, sessionCount: 1 });
  });
});
