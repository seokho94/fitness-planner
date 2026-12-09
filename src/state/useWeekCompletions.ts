import { addDays } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import { parseLocalDate, sessionLocalDate, weekStartOf } from '@/domain/date';
import type { LocalDate } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type WeekCompletionsResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** 그 주 살아 있는 `COMPLETED` 세션의 로컬 날짜, 세션마다 1개 */
  | { status: 'ready'; dates: LocalDate[] };

const LOADING: WeekCompletionsResult = { status: 'loading' };

/**
 * `week`가 속한 월~일의 완료 세션 날짜를 구독한다(T5 7.2절). 세션 날짜는 `startedAt` 로컬 날짜다(T5 1.2절).
 * 진행 중 세션은 완료로 치지 않는다.
 */
export function useWeekCompletions(week: LocalDate): {
  result: WeekCompletionsResult;
  retry: () => void;
} {
  const { sessions } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const monday = weekStartOf(week);
  const result = useLiveQuery(
    async (): Promise<WeekCompletionsResult> => {
      try {
        const start = parseLocalDate(monday);
        const completed = await sessions.listCompleted({
          from: start.toISOString(),
          to: addDays(start, 7).toISOString(),
        });
        return { status: 'ready', dates: completed.map(sessionLocalDate) };
      } catch (error) {
        console.error('[weekly-plan] 이번 주 완료 세션 조회 실패', error);
        return { status: 'error' };
      }
    },
    [sessions, monday, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
