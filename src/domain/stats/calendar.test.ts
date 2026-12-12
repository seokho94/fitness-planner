// S-11 캘린더 (T7 5.1절)
import { describe, expect, it } from 'vitest';
import { STATS_LOOKUP, STATS_SESSIONS, STATS_SETS, statsSession } from '../../test/statsFixture';
import { isAggregatedSession } from '../calc';
import { groupSetsBySession } from './volume';
import { sessionListItem } from './history';
import {
  addMonthKey,
  buildMonthCalendar,
  isMonthKey,
  resolveCalendarMonth,
  type MonthCalendar,
} from './calendar';

const bySession = groupSetsBySession(STATS_SETS);
const items = STATS_SESSIONS.filter(isAggregatedSession).map((s) =>
  sessionListItem(s, bySession.get(s.id) ?? [], STATS_LOOKUP),
);

const marked = (calendar: MonthCalendar) =>
  calendar.weeks
    .flat()
    .filter((d) => d !== null && d.items.length > 0)
    .map((d) => [d!.day, d!.items.length]);

describe('월 달력 (T7 5.1절)', () => {
  it('2026년 9월: 월요일 시작, 1일은 화요일 칸, 30일 뒤 칸은 비운다', () => {
    const calendar = buildMonthCalendar('2026-09', items, '2026-10-01');
    expect(calendar.weeks).toHaveLength(5);
    expect(calendar.weeks[0]![0]).toBeNull();
    expect(calendar.weeks[0]![1]?.day).toBe(1);
    expect(calendar.weeks[4]!.map((d) => d?.day ?? null)).toEqual([
      28,
      29,
      30,
      null,
      null,
      null,
      null,
    ]);
  });

  it('5.1절 예시: 9/27·9/28·9/30에 표시, 월 요약 운동 3회 볼륨 6,240 kg', () => {
    const calendar = buildMonthCalendar('2026-09', items, '2026-10-01');
    expect(marked(calendar)).toEqual([
      [27, 1],
      [28, 1],
      [30, 1],
    ]);
    expect(calendar.sessionCount).toBe(3);
    expect(calendar.volumeKg).toBe(6240);
  });

  it('자정을 넘긴 세션(9/30 23:40 시작)은 10월 1일에 표시하지 않고, 진행 중 세션 C도 없다', () => {
    const october = buildMonthCalendar('2026-10', items, '2026-10-01');
    expect(marked(october)).toEqual([]);
    expect(october.sessionCount).toBe(0);
    expect(october.volumeKg).toBeNull();
  });

  it('9/21·9/23·9/27 세션과 같은 날 2개는 개수로 센다', () => {
    const extra = [
      statsSession('x1', { startedAt: '2026-09-21T10:00:00.000Z' }),
      statsSession('x2', { startedAt: '2026-09-23T10:00:00.000Z' }),
      statsSession('x3', { startedAt: '2026-09-27T01:00:00.000Z' }),
    ].map((s) => sessionListItem(s, [], STATS_LOOKUP));
    const calendar = buildMonthCalendar('2026-09', [...items, ...extra], '2026-10-01');
    expect(marked(calendar)).toEqual([
      [21, 1],
      [23, 1],
      [27, 2],
      [28, 1],
      [30, 1],
    ]);
    // 같은 날 세션은 시작 시각 오름차순
    const day27 = calendar.weeks.flat().find((d) => d?.day === 27)!;
    expect(day27.items.map((i) => i.session.id)[0]).toBe('x3');
  });

  it('오늘과 미래 날짜를 표시한다', () => {
    const calendar = buildMonthCalendar('2026-10', items, '2026-10-01');
    const days = calendar.weeks.flat().filter((d) => d !== null);
    expect(days[0]).toMatchObject({ day: 1, isToday: true, isFuture: false });
    expect(days[1]).toMatchObject({ day: 2, isToday: false, isFuture: true });
  });
});

describe('?month= 해석 (T7 5.1절)', () => {
  it('없거나 잘못된 값은 이번 달', () => {
    expect(resolveCalendarMonth(null, '2026-10-01', '2026-09-27').month).toBe('2026-10');
    expect(resolveCalendarMonth('2026-13', '2026-10-01', '2026-09-27').month).toBe('2026-10');
    expect(resolveCalendarMonth('abc', '2026-10-01', '2026-09-27').month).toBe('2026-10');
  });

  it('이번 달 뒤로는 못 가고, 앞으로는 첫 세션의 달까지', () => {
    expect(resolveCalendarMonth('2026-09', '2026-10-01', '2026-09-27')).toEqual({
      month: '2026-09',
      min: '2026-09',
      max: '2026-10',
    });
    expect(resolveCalendarMonth('2026-11', '2026-10-01', '2026-09-27').month).toBe('2026-10');
    expect(resolveCalendarMonth('2026-05', '2026-10-01', '2026-09-27').month).toBe('2026-09');
    expect(resolveCalendarMonth('2026-05', '2026-10-01', null).month).toBe('2026-10');
    // 첫 세션을 아직 모르면 앞쪽은 자르지 않는다
    expect(resolveCalendarMonth('2026-05', '2026-10-01', undefined).month).toBe('2026-05');
    expect(resolveCalendarMonth('2026-11', '2026-10-01', undefined).month).toBe('2026-10');
  });

  it('달 키 형식과 이동', () => {
    expect(isMonthKey('2026-09')).toBe(true);
    expect(isMonthKey('2026-9')).toBe(false);
    expect(isMonthKey('2026-00')).toBe(false);
    expect(addMonthKey('2026-01', -1)).toBe('2025-12');
    expect(addMonthKey('2025-12', 1)).toBe('2026-01');
  });
});
