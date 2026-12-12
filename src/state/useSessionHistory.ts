import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useMemo, useState } from 'react';
import { StatsService, type SessionWeekPage } from '@/data/statsService';
import type { UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

/** 한 번에 더 읽는 세션 수. 마지막 주는 끝까지 읽으므로 실제로는 조금 더 많을 수 있다 (T7 4.1.3절) */
export const HISTORY_PAGE_SIZE = 30;

export type SessionHistoryResult =
  | { status: 'loading' }
  /** `limit`은 실패한 조회가 읽으려던 세션 수 */
  | { status: 'error'; limit: number }
  | ({
      status: 'ready';
      /** 이 결과를 만든 세션 수 한도 */
      limit: number;
      /** 루틴 이름(삭제된 루틴 포함). 빈 세션이거나 루틴을 찾지 못하면 없다 */
      routineNames: ReadonlyMap<UUID, string>;
    } & SessionWeekPage);

const LOADING: SessionHistoryResult = { status: 'loading' };

export interface SessionHistory {
  result: SessionHistoryResult;
  /** 지금 읽으려는 세션 수 한도. `result.limit`보다 크면 다음 묶음을 읽는 중이다 */
  limit: number;
  loadMore: () => void;
  retry: () => void;
}

/**
 * S-11 목록을 구독한다(T7 4.1.3절). 세션 수정·삭제·가져오기 후 `useLiveQuery`가 다시 계산하고,
 * 이미 불러온 묶음 수는 유지한다.
 */
export function useSessionHistory(): SessionHistory {
  const { exercises, sessions, sets, routines } = useRepositories();
  const stats = useMemo(
    () => new StatsService({ exercises, sessions, sets }),
    [exercises, sessions, sets],
  );
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE);
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<SessionHistoryResult> => {
      try {
        const page = await stats.recentSessionWeeks(limit);
        const routineIds = new Set(
          page.weeks.flatMap((week) => week.items.flatMap((item) => item.session.routineId ?? [])),
        );
        const found = await Promise.all(
          [...routineIds].map((id) => routines.getWithExercises(id, { includeDeleted: true })),
        );
        const routineNames = new Map(
          found.flatMap((r) => (r ? [[r.routine.id, r.routine.name] as const] : [])),
        );
        return { status: 'ready', limit, routineNames, ...page };
      } catch (error) {
        console.error('[history] 세션 목록 조회 실패', error);
        return { status: 'error', limit };
      }
    },
    [stats, routines, limit, attempt],
    LOADING,
  );
  const loadMore = useCallback(() => setLimit((n) => n + HISTORY_PAGE_SIZE), []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, limit, loadMore, retry };
}
