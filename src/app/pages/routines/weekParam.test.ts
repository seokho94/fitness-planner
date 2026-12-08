import { describe, expect, it } from 'vitest';
import { resolveWeek, shiftWeek } from './weekParam';

// 2026-10-01(목) 로컬 정오
const TODAY = new Date(2026, 9, 1, 12);

describe('resolveWeek (T5 5.2절)', () => {
  it('파라미터가 없으면 이번 주', () => {
    expect(resolveWeek(null, TODAY)).toEqual({ monday: '2026-09-28' });
  });

  it('월요일이면 그 주', () => {
    expect(resolveWeek('2026-10-12', TODAY)).toEqual({ monday: '2026-10-12' });
  });

  it('월요일이 아니면 그 주 월요일로 replace', () => {
    expect(resolveWeek('2026-10-01', TODAY)).toEqual({
      monday: '2026-09-28',
      replaceWith: '2026-09-28',
    });
    expect(resolveWeek('2026-10-04', TODAY)).toEqual({
      monday: '2026-09-28',
      replaceWith: '2026-09-28',
    });
  });

  it.each(['2026-13-01', 'abc', '2026-02-30', ''])(
    '형식 오류 %s는 파라미터를 지우고 이번 주',
    (value) => {
      expect(resolveWeek(value, TODAY)).toEqual({ monday: '2026-09-28', replaceWith: null });
    },
  );
});

describe('shiftWeek', () => {
  it('한 주씩 앞뒤로 옮긴다(월·연 경계 포함)', () => {
    expect(shiftWeek('2026-09-28', 1)).toBe('2026-10-05');
    expect(shiftWeek('2026-09-28', -1)).toBe('2026-09-21');
    expect(shiftWeek('2026-12-28', 1)).toBe('2027-01-04');
  });
});
