import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { SessionDetail } from '@/data/repositories/sessionRepository';
import type { UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type SessionDetailResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** 세션이 없거나 삭제됐다 */
  | { status: 'missing' }
  | {
      status: 'ready';
      detail: SessionDetail;
      /** 루틴 이름(삭제된 루틴 포함). 빈 세션이거나 루틴을 찾지 못하면 `null` */
      routineName: string | null;
    };

const LOADING: SessionDetailResult = { status: 'loading' };

/**
 * S-12 세션 상세를 구독한다(T6 3.4절). 살아 있는 세션만 읽으므로, 보는 중에 삭제되면 `missing`으로 바뀐다.
 * 진행 중 세션도 그대로 돌려주며 대체 이동은 화면이 정한다.
 */
export function useSessionDetail(sessionId: UUID): {
  result: SessionDetailResult;
  retry: () => void;
} {
  const { sessions, routines } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<SessionDetailResult> => {
      try {
        const detail = await sessions.getDetail(sessionId);
        if (!detail) return { status: 'missing' };
        const { routineId } = detail.session;
        const routine =
          routineId === null
            ? undefined
            : await routines.getWithExercises(routineId, { includeDeleted: true });
        return { status: 'ready', detail, routineName: routine?.routine.name ?? null };
      } catch (error) {
        console.error('[history] 세션 상세 조회 실패', error);
        return { status: 'error' };
      }
    },
    [sessions, routines, sessionId, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
