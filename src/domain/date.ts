// 로컬 날짜와 요일 변환 (T1 1.2절, 6장)
import { addDays, endOfWeek, format, getDay, isValid, parse, startOfWeek } from 'date-fns';
import type { DayOfWeek, IsoDateTime, LocalDate, WorkoutSession } from './types';

const LOCAL_DATE_FORMAT = 'yyyy-MM-dd';
const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Date를 사용자 로컬 기준 `YYYY-MM-DD`로 바꾼다. */
export function toLocalDate(date: Date): LocalDate {
  return format(date, LOCAL_DATE_FORMAT);
}

/** `YYYY-MM-DD`를 로컬 자정의 Date로 바꾼다. 형식이 틀리거나 없는 날짜면 오류를 던진다. */
export function parseLocalDate(value: LocalDate): Date {
  if (!isLocalDate(value)) {
    throw new RangeError(`LocalDate 형식이 아닙니다: ${value}`);
  }
  return parse(value, LOCAL_DATE_FORMAT, new Date(0));
}

/** `YYYY-MM-DD` 형식이고 실제로 있는 날짜인지 확인한다. */
export function isLocalDate(value: string): boolean {
  if (!LOCAL_DATE_PATTERN.test(value)) return false;
  const date = parse(value, LOCAL_DATE_FORMAT, new Date(0));
  return isValid(date) && format(date, LOCAL_DATE_FORMAT) === value;
}

/** 저장 요일(`0=일 … 6=토`). 로컬 시간 기준이며 `Date.prototype.getDay()`와 같다. */
export function dayOfWeekOf(date: Date | LocalDate): DayOfWeek {
  const d = typeof date === 'string' ? parseLocalDate(date) : date;
  return getDay(d) as DayOfWeek;
}

/** 저장 요일 → 월요일 시작 표시 위치(0~6). `(d + 6) % 7` */
export function toDisplayPosition(dayOfWeek: DayOfWeek): number {
  return (dayOfWeek + 6) % 7;
}

/** 표시 위치(0~6) → 저장 요일 */
export function fromDisplayPosition(position: number): DayOfWeek {
  return ((position + 1) % 7) as DayOfWeek;
}

/** 표시 순서 (월 화 수 목 금 토 일) */
export const DISPLAY_DAY_ORDER: readonly DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

/** 주의 시작 요일. 항상 월요일이다(Q-3 확정, T1 6장). */
export const WEEK_STARTS_ON = 1;

/**
 * 세션의 날짜 = `startedAt`을 로컬 시간대로 바꾼 날짜 (C-3, T1 1.2절).
 * 히스토리·캘린더·주간 집계·통계 기간 귀속은 모두 이 값을 쓴다.
 */
export function sessionLocalDate(
  session: Pick<WorkoutSession, 'startedAt'> | IsoDateTime,
): LocalDate {
  const startedAt = typeof session === 'string' ? session : session.startedAt;
  return toLocalDate(new Date(startedAt));
}

/** 그 날짜가 속한 주의 월요일(로컬 날짜) */
export function weekStartOf(date: Date | LocalDate): LocalDate {
  const d = typeof date === 'string' ? parseLocalDate(date) : date;
  return toLocalDate(startOfWeek(d, { weekStartsOn: WEEK_STARTS_ON }));
}

/** 그 날짜가 속한 주의 일요일(로컬 날짜) */
export function weekEndOf(date: Date | LocalDate): LocalDate {
  const d = typeof date === 'string' ? parseLocalDate(date) : date;
  return toLocalDate(endOfWeek(d, { weekStartsOn: WEEK_STARTS_ON }));
}

/** 그 날짜가 속한 월~일 7일(로컬 날짜, 월요일부터) */
export function weekDatesOf(date: Date | LocalDate): LocalDate[] {
  const monday = parseLocalDate(weekStartOf(date));
  return Array.from({ length: 7 }, (_, i) => toLocalDate(addDays(monday, i)));
}
