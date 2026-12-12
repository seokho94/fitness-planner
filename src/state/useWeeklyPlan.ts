import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { Routine, WeeklyPlan } from '@/domain/types';
import { useRepositories } from './useRepositories';

export interface RoutineOption {
  routine: Routine;
  /** 살아 있는 RoutineExercise 수 */
  exerciseCount: number;
}

export type WeeklyPlanResult =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      /** 살아 있는 루틴, S-05와 같은 순서(`updatedAt` 최신순) */
      routines: RoutineOption[];
      /** 살아 있는 배정, 요일마다 최대 1건 */
      plans: WeeklyPlan[];
    };

const LOADING: WeeklyPlanResult = { status: 'loading' };

/**
 * 주간 계획(S-07)이 쓰는 루틴 목록과 요일 배정을 함께 구독한다(T5 5장).
 * 다른 화면·탭에서 루틴을 지우거나 배정을 바꾸면 바로 바뀐다(T5 5.6절).
 */
export function useWeeklyPlan(): { result: WeeklyPlanResult; retry: () => void } {
  const { routines, weeklyPlans } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<WeeklyPlanResult> => {
      try {
        const [list, plans] = await Promise.all([routines.list(), weeklyPlans.listForWeek()]);
        const details = await Promise.all(list.map((r) => routines.getWithExercises(r.id)));
        const options = list.map((routine, i) => ({
          routine,
          exerciseCount: details[i]?.exercises.length ?? 0,
        }));
        // 삭제된 루틴을 가리키는 배정은 휴식일로 본다(T1 1.3절).
        const alive = new Set(list.map((r) => r.id));
        return {
          status: 'ready',
          routines: options,
          plans: plans.filter((p) => alive.has(p.routineId)),
        };
      } catch (error) {
        console.error('[weekly-plan] 주간 계획 조회 실패', error);
        return { status: 'error' };
      }
    },
    [routines, weeklyPlans, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
