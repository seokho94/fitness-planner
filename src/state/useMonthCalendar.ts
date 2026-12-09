import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useMemo, useState } from 'react';
import { StatsService } from '@/data/statsService';
import { sessionLocalDate } from '@/domain/date';
import type { MonthKey, SessionListItem } from '@/domain/stats';
import type { LocalDate, UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type MonthCalendarResult =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      /** 이 결과를 만든 달 */
      month: MonthKey;
      /** 첫 집계 대상 세션의 날짜. 없으면 캘린더 대신 빈 상태 (T7 5.1절) */
      firstSessionDate: LocalDate | null;
      /** 그 달 세션 항목, `startedAt` 오름차순 */
      items: SessionListItem[];
      /** 루틴 이름(삭제된 루틴 포함) */
      routineNames: ReadonlyMap<UUID, string>;
    };

const LOADING: MonthCalendarResult = { status: 'loading' };

/**
 * S-11 캘린더 한 달을 구독한다(T7 5.1절). 세션 수정·삭제·가져오기 후 `useLiveQuery`가 다시 계산한다.
 */
export function useMonthCalendar(month: MonthKey): {
  result: MonthCalendarResult;
  retry: () => void;
} {
  const { exercises, sessions, sets, routines } = useRepositories();
  const stats = useMemo(
    () => new StatsService({ exercises, sessions, sets }),
    [exercises, sessions, sets],
  );
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<MonthCalendarResult> => {
      try {
        const first = await sessions.getFirstCompletedStartedAt();
        const items = first === null ? [] : await stats.monthSessions(month);
        const routineIds = new Set(items.flatMap((item) => item.session.routineId ?? []));
        const found = await Promise.all(
          [...routineIds].map((id) => routines.getWithExercises(id, { includeDeleted: true })),
        );
        const routineNames = new Map(
          found.flatMap((r) => (r ? [[r.routine.id, r.routine.name] as const] : [])),
        );
        return {
          status: 'ready',
          month,
          firstSessionDate: first === null ? null : sessionLocalDate(first),
          items,
          routineNames,
        };
      } catch (error) {
        console.error('[history] 캘린더 조회 실패', error);
        return { status: 'error' };
      }
    },
    [stats, sessions, routines, month, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
