// 주간 계획 완료 현황 (T5 7.2절, F-RT-05). S-07 요일 행과 S-01 이번 주 블록이 같이 쓴다.
import { dayOfWeekOf, weekDatesOf, weekStartOf } from './date';
import type { DayOfWeek, LocalDate } from './types';

/**
 * 요일 상태 (T5 7.2절 표). `none`은 지난 주 이전의 배정 있는 미완료 날짜로, 상태를 비워 둔다.
 * 과거 배정 이력이 없어서 `missed`는 이번 주에만 쓴다.
 */
export type DayStatus = 'completed' | 'today' | 'missed' | 'planned' | 'rest' | 'none';

export interface WeekDayStatus {
  date: LocalDate;
  dayOfWeek: DayOfWeek;
  assigned: boolean;
  status: DayStatus;
}

export interface WeekProgress {
  /** 월요일부터 7일 */
  days: WeekDayStatus[];
  /** 배정된 요일 수(완료 요약의 분모) */
  assignedCount: number;
  /** 배정된 요일 중 완료한 요일 수(분자). 휴식일에 한 운동은 넣지 않는다 */
  completedCount: number;
  /** 그 주 `COMPLETED` 세션 수. 배정이 없을 때 `운동 N회`에 쓴다 */
  sessionCount: number;
}

/**
 * 한 주의 요일 상태와 완료 요약 (T5 7.2절).
 * @param week 그 주에 속한 아무 날짜
 * @param assignedDays 살아 있는 배정의 요일(배정은 매주 같다, T5 5.1절)
 * @param completedDates 그 주 살아 있는 `COMPLETED` 세션의 로컬 날짜(세션마다 1개, 중복 가능)
 */
export function judgeWeek(
  week: LocalDate,
  today: LocalDate,
  assignedDays: readonly DayOfWeek[],
  completedDates: readonly LocalDate[],
): WeekProgress {
  const isThisWeek = weekStartOf(week) === weekStartOf(today);
  const done = new Set(completedDates);
  const days = weekDatesOf(week).map((date): WeekDayStatus => {
    const dayOfWeek = dayOfWeekOf(date);
    const assigned = assignedDays.includes(dayOfWeek);
    return { date, dayOfWeek, assigned, status: statusOf(date, today, assigned, done, isThisWeek) };
  });
  const weekDates = new Set(days.map((day) => day.date));
  return {
    days,
    assignedCount: days.filter((day) => day.assigned).length,
    completedCount: days.filter((day) => day.assigned && day.status === 'completed').length,
    sessionCount: completedDates.filter((date) => weekDates.has(date)).length,
  };
}

function statusOf(
  date: LocalDate,
  today: LocalDate,
  assigned: boolean,
  done: ReadonlySet<LocalDate>,
  isThisWeek: boolean,
): DayStatus {
  // 우선순위는 표의 위에서부터. 완료는 배정·루틴 일치와 관계없다.
  if (done.has(date)) return 'completed';
  if (!assigned) return 'rest';
  if (date === today) return 'today';
  if (date > today) return 'planned';
  return isThisWeek ? 'missed' : 'none';
}
