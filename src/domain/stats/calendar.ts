// S-11 캘린더 보기의 월 달력과 월 요약 (T7 5.1절, F-ST-02)
import { addMonths, format, getDaysInMonth, isValid, parse } from 'date-fns';
import { dayOfWeekOf, toDisplayPosition, toLocalDate } from '../date';
import type { LocalDate } from '../types';
import type { SessionListItem } from './history';
import { sumVolumes } from './volume';

/** 달 키 `YYYY-MM` (URL `?month=`) */
export type MonthKey = string;

const MONTH_KEY_FORMAT = 'yyyy-MM';
const MONTH_KEY_PATTERN = /^\d{4}-\d{2}$/;

/** 날짜가 속한 달 키 */
export function monthKeyOf(date: Date | LocalDate): MonthKey {
  return typeof date === 'string' ? date.slice(0, 7) : format(date, MONTH_KEY_FORMAT);
}

/** `YYYY-MM` 형식이고 실제로 있는 달인지 */
export function isMonthKey(value: string): boolean {
  if (!MONTH_KEY_PATTERN.test(value)) return false;
  const date = parse(value, MONTH_KEY_FORMAT, new Date(0));
  return isValid(date) && format(date, MONTH_KEY_FORMAT) === value;
}

/** 달 키 → 그 달 1일 로컬 자정 */
export function monthStartOf(month: MonthKey): Date {
  return parse(month, MONTH_KEY_FORMAT, new Date(0));
}

/** 달 키를 `delta`달 옮긴다 */
export function addMonthKey(month: MonthKey, delta: number): MonthKey {
  return monthKeyOf(addMonths(monthStartOf(month), delta));
}

export interface CalendarMonthBounds {
  /** 보여 줄 달 */
  month: MonthKey;
  /** 갈 수 있는 가장 앞 달(첫 집계 대상 세션이 있는 달). 세션이 없으면 이번 달 */
  min: MonthKey;
  /** 이번 달 */
  max: MonthKey;
}

/**
 * URL `?month=` 값을 보여 줄 달로 바꾼다 (T7 5.1절). 없거나 잘못된 값은 이번 달,
 * 이번 달보다 뒤면 이번 달, 첫 세션의 달보다 앞이면 첫 세션의 달이다.
 * 첫 세션 날짜를 아직 모르면(`undefined`, 읽는 중) 앞쪽은 자르지 않는다.
 */
export function resolveCalendarMonth(
  raw: string | null,
  today: LocalDate,
  firstSessionDate: LocalDate | null | undefined,
): CalendarMonthBounds {
  const max = monthKeyOf(today);
  let month = raw !== null && isMonthKey(raw) ? raw : max;
  if (month > max) month = max;
  if (firstSessionDate === undefined) return { month, min: month, max };
  const first = firstSessionDate === null ? max : monthKeyOf(firstSessionDate);
  const min = first < max ? first : max;
  if (month < min) month = min;
  return { month, min, max };
}

export interface CalendarDay {
  date: LocalDate;
  /** 1~31 */
  day: number;
  /** 그날 세션, `startedAt` 오름차순 */
  items: SessionListItem[];
  isToday: boolean;
  /** 오늘 뒤의 날. 흐리게 그리고 누를 수 없다 */
  isFuture: boolean;
}

export interface MonthCalendar {
  month: MonthKey;
  /** 월요일 시작 7칸씩. 앞뒤 달 칸은 `null` */
  weeks: (CalendarDay | null)[][];
  /** 그 달 집계 대상 세션 수 */
  sessionCount: number;
  /** 그 달 볼륨. `WEIGHT_REPS` 집계 대상 세트가 없으면 `null`(`볼륨 –`, I-24) */
  volumeKg: number | null;
}

/**
 * 한 달의 달력 칸과 월 요약 (T7 5.1절). 세션은 세션 날짜(`startedAt` 로컬)로 칸에 넣고,
 * 그 달이 아닌 세션은 빠진다.
 */
export function buildMonthCalendar(
  month: MonthKey,
  items: readonly SessionListItem[],
  today: LocalDate,
): MonthCalendar {
  const start = monthStartOf(month);
  const inMonth = items
    .filter((item) => monthKeyOf(item.localDate) === month)
    .sort((a, b) => a.session.startedAt.localeCompare(b.session.startedAt));
  const byDate = new Map<LocalDate, SessionListItem[]>();
  for (const item of inMonth) {
    const list = byDate.get(item.localDate);
    if (list) list.push(item);
    else byDate.set(item.localDate, [item]);
  }

  const cells: (CalendarDay | null)[] = Array.from(
    { length: toDisplayPosition(dayOfWeekOf(start)) },
    () => null,
  );
  for (let day = 1; day <= getDaysInMonth(start); day++) {
    const date = toLocalDate(new Date(start.getFullYear(), start.getMonth(), day));
    cells.push({
      date,
      day,
      items: byDate.get(date) ?? [],
      isToday: date === today,
      isFuture: date > today,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return {
    month,
    weeks,
    sessionCount: inMonth.length,
    volumeKg: sumVolumes(inMonth.map((item) => item.volumeKg)),
  };
}
