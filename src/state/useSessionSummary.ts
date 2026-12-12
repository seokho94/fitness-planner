import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { SessionDetail } from '@/data/repositories/sessionRepository';
import type { UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type SessionSummaryResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** 살아 있는 `COMPLETED` 세션이 아님(없음, 삭제됨, 진행 중) */
  | { status: 'unavailable' }
  | {
      status: 'ready';
      detail: SessionDetail;
      /** 루틴 이름(삭제된 루틴 포함). 빈 세션이거나 루틴을 찾지 못하면 `null` */
      routineName: string | null;
    };

const LOADING: SessionSummaryResult = { status: 'loading' };

/**
 * S-10 세션 요약 데이터 (T6 3.3절, 4.6.5절). 다른 탭에서 지우면 `useLiveQuery`로 바로 `unavailable`이 된다.
 */
export function useSessionSummary(sessionId: UUID): {
  result: SessionSummaryResult;
  retry: () => void;
} {
  const { sessions, routines } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<SessionSummaryResult> => {
      try {
        const detail = await sessions.getDetail(sessionId);
        if (!detail || detail.session.status !== 'COMPLETED') return { status: 'unavailable' };
        const { routineId } = detail.session;
        const routine =
          routineId === null
            ? undefined
            : await routines.getWithExercises(routineId, { includeDeleted: true });
        return { status: 'ready', detail, routineName: routine?.routine.name ?? null };
      } catch (error) {
        console.error('[workout] 세션 요약 조회 실패', error);
        return { status: 'error' };
      }
    },
    [sessions, routines, sessionId, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
