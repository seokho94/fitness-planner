import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import { StatsService } from '@/data/statsService';
import type { ExerciseSessionRecord } from '@/domain/stats';
import type { UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type ExerciseStatsResult =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      /** 기록 목록, `startedAt` 내림차순. 기간과 무관하게 전체다 (T7 4.2.1절 #7) */
      records: ExerciseSessionRecord[];
      /** 루틴 id → 이름(삭제된 루틴 포함). 세션 머리글에 쓴다 */
      routineNames: ReadonlyMap<UUID, string>;
    };

const LOADING: ExerciseStatsResult = { status: 'loading' };

/**
 * S-03 추이·기록 영역 데이터 (T7 4.2절). 세션 종료·수정·삭제 뒤 `useLiveQuery`로 다시 계산한다(T7 2.1절).
 */
export function useExerciseStats(exerciseId: UUID): {
  result: ExerciseStatsResult;
  retry: () => void;
} {
  const { exercises, sessions, sets, routines } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<ExerciseStatsResult> => {
      try {
        const service = new StatsService({ exercises, sessions, sets });
        const { records } = await service.exerciseStats(exerciseId);
        const routineIds = [
          ...new Set(records.flatMap((r) => (r.session.routineId ? [r.session.routineId] : []))),
        ];
        const found = await Promise.all(
          routineIds.map((id) => routines.getWithExercises(id, { includeDeleted: true })),
        );
        const routineNames = new Map(
          found.flatMap((r) => (r ? [[r.routine.id, r.routine.name] as const] : [])),
        );
        return { status: 'ready', records, routineNames };
      } catch (error) {
        console.error('[stats] 운동별 기록 조회 실패', error);
        return { status: 'error' };
      }
    },
    [exercises, sessions, sets, routines, exerciseId, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
