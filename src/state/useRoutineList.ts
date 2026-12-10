import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { DayOfWeek, Routine } from '@/domain/types';
import { useRepositories } from './useRepositories';

/** S-05 루틴 카드 한 장의 값 (T5 3.1절) */
export interface RoutineSummary {
  routine: Routine;
  exerciseCount: number;
  /** 살아 있는 항목의 `targetSets` 합 */
  setCount: number;
  /** 이 루틴을 가리키는 살아 있는 WeeklyPlan의 요일 */
  days: DayOfWeek[];
}

export type RoutineListResult =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; routines: RoutineSummary[] };

const LOADING: RoutineListResult = { status: 'loading' };

/**
 * 살아 있는 루틴을 `updatedAt` 최신순으로, 운동 수·세트 합·배정 요일과 함께 구독한다(T5 3절).
 * 조회가 실패하면 렌더 중에 던지지 않고 `error`를 돌려준다. `retry`는 다시 구독한다.
 */
export function useRoutineList(): { result: RoutineListResult; retry: () => void } {
  const { routines, weeklyPlans } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<RoutineListResult> => {
      try {
        const [list, plans] = await Promise.all([routines.list(), weeklyPlans.listForWeek()]);
        const details = await Promise.all(list.map((r) => routines.getWithExercises(r.id)));
        return {
          status: 'ready',
          routines: list.map((routine, i) => {
            const exercises = details[i]?.exercises ?? [];
            return {
              routine,
              exerciseCount: exercises.length,
              setCount: exercises.reduce((sum, item) => sum + item.targetSets, 0),
              days: plans.filter((p) => p.routineId === routine.id).map((p) => p.dayOfWeek),
            };
          }),
        };
      } catch (error) {
        console.error('[routines] 목록 조회 실패', error);
        return { status: 'error' };
      }
    },
    [routines, weeklyPlans, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
