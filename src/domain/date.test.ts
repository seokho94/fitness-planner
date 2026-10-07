import { describe, expect, it } from 'vitest';
import {
  DISPLAY_DAY_ORDER,
  dayOfWeekOf,
  fromDisplayPosition,
  isLocalDate,
  parseLocalDate,
  toDisplayPosition,
  toLocalDate,
} from './date';
import type { DayOfWeek } from './types';

describe('LocalDate 변환', () => {
  it('Date를 로컬 기준 YYYY-MM-DD로 바꾼다', () => {
    expect(toLocalDate(new Date(2026, 9, 1, 23, 59))).toBe('2026-10-01');
    expect(toLocalDate(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });

  it('YYYY-MM-DD를 로컬 자정으로 바꾸고 다시 같은 문자열이 된다', () => {
    const date = parseLocalDate('2026-09-28');

    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 8, 28, 0,
    ]);
    expect(toLocalDate(date)).toBe('2026-09-28');
  });

  it('형식이 틀리거나 없는 날짜는 거부한다', () => {
    expect(isLocalDate('2026-02-28')).toBe(true);
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('2026-9-28')).toBe(false);
    expect(isLocalDate('2026-09-28T00:00:00Z')).toBe(false);
    expect(() => parseLocalDate('2026-13-01')).toThrow(RangeError);
  });
});

describe('요일 변환 (T1 6장)', () => {
  it('2026-09-28(월)은 저장값 1, 표시 위치 0이다', () => {
    const dow = dayOfWeekOf('2026-09-28');

    expect(dow).toBe(1);
    expect(toDisplayPosition(dow)).toBe(0);
  });

  it('2026-09-27(일)은 저장값 0, 표시 위치 6이다', () => {
    const dow = dayOfWeekOf('2026-09-27');

    expect(dow).toBe(0);
    expect(toDisplayPosition(dow)).toBe(6);
  });

  it('2026-10-01(목)은 저장값 4, 표시 위치 3이다', () => {
    const dow = dayOfWeekOf(new Date(2026, 9, 1, 12));

    expect(dow).toBe(4);
    expect(toDisplayPosition(dow)).toBe(3);
  });

  it('표시 위치와 저장값은 서로 되돌릴 수 있고 표시 순서는 월~일이다', () => {
    const days: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

    expect(days.map(toDisplayPosition)).toEqual([6, 0, 1, 2, 3, 4, 5]);
    for (const d of days) {
      expect(fromDisplayPosition(toDisplayPosition(d))).toBe(d);
    }
    expect(DISPLAY_DAY_ORDER).toEqual([0, 1, 2, 3, 4, 5, 6].map(fromDisplayPosition));
  });
});
