import { addDays } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import { dayOfWeekOf, parseLocalDate, toLocalDate } from '@/domain/date';
import type { LocalDate, Routine, UUID, WeeklyPlan } from '@/domain/types';
import { useRepositories } from './useRepositories';

/** 오늘 블록 판정 결과 (T5 6.2절). 진행 중 세션 여부(상태 A)는 따로 구독한다 */
export type TodayJudgement =
  /** 상태 B: 오늘 요일에 살아 있는 배정이 있다 */
  | { kind: 'routine'; routineId: UUID }
  /** 상태 C: 오늘은 배정이 없고 다른 요일에는 있다. `next`는 내일부터 6일 뒤까지 가장 가까운 배정 */
  | { kind: 'rest'; next: { date: LocalDate; routineId: UUID } | null }
  /** 상태 C': 루틴은 있지만 배정이 하나도 없다 */
  | { kind: 'unplanned' }
  /** 상태 D: 살아 있는 루틴이 없다 */
  | { kind: 'noRoutine' };

/**
 * 상태 B·C·C'·D 판정 (T5 6.2절 흐름도). `routines`·`plans`는 살아 있는 레코드다.
 * 삭제된 루틴을 가리키는 배정은 없는 것으로 본다(T5 6.5절).
 */
export function judgeToday(
  today: LocalDate,
  routines: readonly Pick<Routine, 'id'>[],
  plans: readonly WeeklyPlan[],
): TodayJudgement {
  if (routines.length === 0) return { kind: 'noRoutine' };
  const alive = new Set(routines.map((r) => r.id));
  const live = plans.filter((p) => alive.has(p.routineId));
  if (live.length === 0) return { kind: 'unplanned' };
  const planOn = (date: LocalDate) => live.find((p) => p.dayOfWeek === dayOfWeekOf(date));
  const todayPlan = planOn(today);
  if (todayPlan) return { kind: 'routine', routineId: todayPlan.routineId };
  const start = parseLocalDate(today);
  for (let i = 1; i <= 6; i++) {
    const date = toLocalDate(addDays(start, i));
    const plan = planOn(date);
    if (plan) return { kind: 'rest', next: { date, routineId: plan.routineId } };
  }
  return { kind: 'rest', next: null };
}

export type TodayBlock =
  | {
      kind: 'routine';
      routine: Routine;
      exerciseCount: number;
      /** 살아 있는 항목의 `targetSets` 합 */
      setCount: number;
      /** `orderIndex` 순 운동 이름 */
      exerciseNames: string[];
      /** 오늘 날짜에 살아 있는 `COMPLETED` 세션이 있다(B 변형 "오늘 이미 완료") */
      completedToday: boolean;
    }
  | { kind: 'rest'; next: { date: LocalDate; routineName: string } | null }
  | { kind: 'unplanned' }
  | { kind: 'noRoutine' };

export type HomeTodayResult =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; block: TodayBlock };

const LOADING: HomeTodayResult = { status: 'loading' };

/**
 * 홈 블록 ②(오늘)를 구독한다(T5 6.2절). 루틴·배정·세션이 바뀌면 `useLiveQuery`로 다시 판정한다.
 * `today`가 바뀌면(자정, 앱 복귀) 그 날짜로 다시 판정한다(T5 6.6절).
 */
export function useHomeToday(today: LocalDate): { result: HomeTodayResult; retry: () => void } {
  const { routines, weeklyPlans, exercises, sessions } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<HomeTodayResult> => {
      try {
        const [list, plans] = await Promise.all([routines.list(), weeklyPlans.listForWeek()]);
        const judged = judgeToday(today, list, plans);
        const nameOf = (id: UUID) => list.find((r) => r.id === id)?.name ?? '';
        if (judged.kind === 'rest') {
          const { next } = judged;
          return {
            status: 'ready',
            block: {
              kind: 'rest',
              next: next && { date: next.date, routineName: nameOf(next.routineId) },
            },
          };
        }
        if (judged.kind !== 'routine') return { status: 'ready', block: judged };

        const start = parseLocalDate(today);
        const [detail, completed] = await Promise.all([
          routines.getWithExercises(judged.routineId),
          sessions.listCompleted({
            from: start.toISOString(),
            to: addDays(start, 1).toISOString(),
          }),
        ]);
        if (!detail) throw new Error(`오늘 루틴을 찾지 못했어요: ${judged.routineId}`);
        const found = await Promise.all(
          detail.exercises.map((item) => exercises.getById(item.exerciseId, { includeDeleted: true })),
        );
        return {
          status: 'ready',
          block: {
            kind: 'routine',
            routine: detail.routine,
            exerciseCount: detail.exercises.length,
            setCount: detail.exercises.reduce((sum, item) => sum + item.targetSets, 0),
            exerciseNames: found.flatMap((exercise) => (exercise ? [exercise.name] : [])),
            completedToday: completed.length > 0,
          },
        };
      } catch (error) {
        console.error('[home] 오늘 블록 조회 실패', error);
        return { status: 'error' };
      }
    },
    [routines, weeklyPlans, exercises, sessions, today, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
