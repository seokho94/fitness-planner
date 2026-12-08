// S-07 `?week=` 처리 (T5 5.2절)
import { addDays } from 'date-fns';
import { isLocalDate, parseLocalDate, toLocalDate, weekStartOf } from '@/domain/date';
import type { LocalDate } from '@/domain/types';

export const WEEK_PARAM = 'week';

export interface ResolvedWeek {
  /** 보여 줄 주의 월요일 */
  monday: LocalDate;
  /**
   * URL을 고쳐야 하면 바꿀 `?week` 값. `null`이면 파라미터를 지운다.
   * `undefined`면 그대로 둔다.
   */
  replaceWith?: LocalDate | null;
}

/**
 * - 없음: 이번 주
 * - 올바른 월요일: 그 주
 * - 올바른 날짜, 월요일 아님: 그 주 월요일로 replace
 * - 형식 오류: 파라미터를 지우고 이번 주
 */
export function resolveWeek(param: string | null, today: Date): ResolvedWeek {
  const thisWeek = weekStartOf(today);
  if (param === null) return { monday: thisWeek };
  if (!isLocalDate(param)) return { monday: thisWeek, replaceWith: null };
  const monday = weekStartOf(param);
  return monday === param ? { monday } : { monday, replaceWith: monday };
}

/** 월요일에서 `weeks`주 옮긴 월요일 */
export function shiftWeek(monday: LocalDate, weeks: number): LocalDate {
  return toLocalDate(addDays(parseLocalDate(monday), weeks * 7));
}
