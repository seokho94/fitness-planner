// 부위별 세트 수 (T7 5.2절, F-ST-06). 계산은 T1 5.3절, Q-1 확정: 주 부위만 세트당 1.
import { isAggregatedSet, type ExerciseLookup } from '../calc';
import { MUSCLE_GROUPS, type MuscleGroup } from '../enums';
import type { WorkoutSession, WorkoutSet } from '../types';

export interface MuscleSetCount {
  muscle: MuscleGroup;
  /** 집계 대상 세트 수 */
  sets: number;
  /** `WEIGHT_REPS`·`REPS_ONLY` 세트의 `reps` 합. 그런 세트가 없으면(`DURATION`만, 0세트) `null` */
  reps: number | null;
}

/**
 * 기간 안 부위별 세트 수. 13개 부위를 모두 돌려주며(0세트 포함) 세트 수 내림차순,
 * 같으면 `MuscleGroup` 정의 순이다. 보조 부위(`secondaryMuscles`)는 더하지 않는다.
 * 기간은 호출하는 쪽에서 세션을 미리 거른다.
 */
export function muscleSetCounts(
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): MuscleSetCount[] {
  const counts = new Map<MuscleGroup, MuscleSetCount>(
    MUSCLE_GROUPS.map((muscle) => [muscle, { muscle, sets: 0, reps: null }]),
  );
  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  for (const set of sets) {
    const session = sessionById.get(set.sessionId);
    if (session === undefined || !isAggregatedSet(set, session)) continue;
    const exercise = exercises.get(set.exerciseId);
    if (exercise === undefined) continue;
    const entry = counts.get(exercise.primaryMuscle)!;
    entry.sets += 1;
    if (exercise.trackingType !== 'DURATION') entry.reps = (entry.reps ?? 0) + (set.reps ?? 0);
  }

  const order = (m: MuscleGroup) => MUSCLE_GROUPS.indexOf(m);
  return [...counts.values()].sort((a, b) => b.sets - a.sets || order(a.muscle) - order(b.muscle));
}
