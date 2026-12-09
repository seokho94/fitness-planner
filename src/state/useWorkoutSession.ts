import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { PreviousRecord } from '@/data/repositories/setRepository';
import type { Exercise, RoutineExercise, UUID, WorkoutSession, WorkoutSet } from '@/domain/types';
import { useRepositories } from './useRepositories';

/** S-08 운동 블록: 운동 하나와 그 세트 (T6 1.2절) */
export interface ExerciseBlock {
  exercise: Exercise;
  exerciseOrder: number;
  /** 루틴 항목의 휴식 시간. 빈 세션·루틴에 없는 운동이면 `null`(기본 휴식 시간을 쓴다, T6 4.4.5절) */
  restSec: number | null;
  /** `setOrder` 오름차순 */
  sets: WorkoutSet[];
}

export type WorkoutSessionResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** 살아 있는 진행 중 세션이 없음 */
  | { status: 'none' }
  | {
      status: 'ready';
      session: WorkoutSession;
      /** 루틴 이름(삭제된 루틴 포함). 빈 세션이거나 루틴을 찾지 못하면 `null` */
      routineName: string | null;
      /** `exerciseOrder` 오름차순 */
      blocks: ExerciseBlock[];
    };

const LOADING: WorkoutSessionResult = { status: 'loading' };

/**
 * 진행 중 세션과 세트를 구독한다(T6 2.2절). 화면 표시는 DB 값을 따르고, 저장하면 바로 다시 그려진다.
 */
export function useWorkoutSession(): { result: WorkoutSessionResult; retry: () => void } {
  const { sessions, routines } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<WorkoutSessionResult> => {
      try {
        const current = await sessions.getInProgress();
        if (!current) return { status: 'none' };
        const detail = await sessions.getDetail(current.session.id);
        if (!detail) return { status: 'none' };
        const { session, sets, exercises } = detail;
        const routine =
          session.routineId === null
            ? undefined
            : await routines.getWithExercises(session.routineId, { includeDeleted: true });
        return {
          status: 'ready',
          session,
          routineName: routine?.routine.name ?? null,
          blocks: toBlocks(sets, exercises, routine?.exercises ?? []),
        };
      } catch (error) {
        console.error('[workout] 진행 중 세션 조회 실패', error);
        return { status: 'error' };
      }
    },
    [sessions, routines, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}

/** 세트를 `exerciseOrder`로 묶는다. 운동 레코드가 없는 블록(데이터 손상)은 그리지 않는다. */
function toBlocks(
  sets: readonly WorkoutSet[],
  exercises: readonly Exercise[],
  routineItems: readonly RoutineExercise[],
): ExerciseBlock[] {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const restById = new Map(routineItems.map((item) => [item.exerciseId, item.restSec]));
  const blocks: ExerciseBlock[] = [];
  for (const set of sets) {
    const last = blocks.at(-1);
    if (last && last.exerciseOrder === set.exerciseOrder) {
      last.sets.push(set);
      continue;
    }
    const exercise = byId.get(set.exerciseId);
    if (!exercise) continue;
    const restSec = restById.get(exercise.id) ?? null;
    blocks.push({ exercise, exerciseOrder: set.exerciseOrder, restSec, sets: [set] });
  }
  return blocks;
}

export type PreviousRecordResult =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; record: PreviousRecord | null };

const PREVIOUS_LOADING: PreviousRecordResult = { status: 'loading' };

/**
 * 운동 블록의 이전 기록(T6 4.5.2절). 블록마다 한 번 구독한다.
 */
export function usePreviousRecord(exerciseId: UUID, sessionId: UUID): PreviousRecordResult {
  const { sets } = useRepositories();
  return useLiveQuery(
    async (): Promise<PreviousRecordResult> => {
      try {
        return { status: 'ready', record: await sets.getPrevious(exerciseId, sessionId) };
      } catch (error) {
        console.error('[workout] 이전 기록 조회 실패', error);
        return { status: 'error' };
      }
    },
    [sets, exerciseId, sessionId],
    PREVIOUS_LOADING,
  );
}
