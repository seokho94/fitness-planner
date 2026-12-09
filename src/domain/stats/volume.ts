// 볼륨 집계 (T7 2.2절, F-ST-04). 세트 볼륨·집계 대상 판정은 T9 계산 함수(calc.ts)를 쓴다.
import {
  isAggregatedSet,
  sessionSummary,
  setVolume,
  type ExerciseInfo,
  type ExerciseLookup,
} from '../calc';
import type { UUID, WorkoutSession, WorkoutSet } from '../types';
import { bucketIndexOf, type ResolvedRange } from './range';

/** 계산용 운동 정보에 이름을 더한 것. 운동별 볼륨에서 동률을 이름으로 가른다(이름이 없으면 id) */
export type StatsExerciseLookup = ReadonlyMap<UUID, ExerciseInfo & { name?: string }>;

/**
 * 세션 볼륨(kg). `WEIGHT_REPS` 집계 대상 세트가 하나도 없으면 `null`(`–`)이고,
 * 0kg 세트만 있으면 0이다 (T7 2.2절, I-24).
 */
export function sessionVolume(
  session: WorkoutSession,
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): number | null {
  const summary = sessionSummary(session, sets, exercises);
  return summary.weightRepsSetCount === 0 ? null : summary.volumeKg;
}

/** 여러 세션의 볼륨 합. 모든 세션의 볼륨이 `null`이면 `null` (주·월 머리글 `–` 규칙) */
export function sumVolumes(volumes: readonly (number | null)[]): number | null {
  let total: number | null = null;
  for (const v of volumes) {
    if (v !== null) total = (total ?? 0) + v;
  }
  return total;
}

/** 세션 id → 그 세션의 세트 */
export function groupSetsBySession(sets: readonly WorkoutSet[]): Map<UUID, WorkoutSet[]> {
  const result = new Map<UUID, WorkoutSet[]>();
  for (const set of sets) {
    const list = result.get(set.sessionId);
    if (list) list.push(set);
    else result.set(set.sessionId, [set]);
  }
  return result;
}

export interface VolumeBucket {
  /** 버킷 시작 로컬 날짜 */
  key: string;
  /** 차트 값. 세션이나 `WEIGHT_REPS` 세트가 없어도 0 (T7 2.2절) */
  volumeKg: number;
  /** 버킷 안 집계 대상 세션 수 */
  sessionCount: number;
}

export interface PeriodVolume {
  buckets: VolumeBucket[];
  /** 기간 합계 */
  totalKg: number;
  /** 기간에 `WEIGHT_REPS` 집계 대상 세트가 있는지. 없으면 "중량 운동이 없어요" 빈 상태 (T7 4.3.4절) */
  hasWeightReps: boolean;
  /** 기간 안 집계 대상 세션 수 */
  sessionCount: number;
}

/**
 * 기간 볼륨 (T7 2.2절, 4.3절). 세션 날짜(`startedAt` 로컬)가 속한 버킷에 세션 볼륨을 더한다.
 * 기간 밖 세션과 집계 대상이 아닌 세션은 빠진다.
 */
export function periodVolume(
  range: ResolvedRange,
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): PeriodVolume {
  const buckets: VolumeBucket[] = range.buckets.map((b) => ({
    key: b.key,
    volumeKg: 0,
    sessionCount: 0,
  }));
  const setsBySession = groupSetsBySession(sets);
  let hasWeightReps = false;
  let sessionCount = 0;

  for (const session of sessions) {
    if (session.deletedAt !== null || session.status !== 'COMPLETED') continue;
    const index = bucketIndexOf(range.buckets, session.startedAt);
    if (index < 0) continue;
    const volume = sessionVolume(session, setsBySession.get(session.id) ?? [], exercises);
    const bucket = buckets[index]!;
    bucket.sessionCount += 1;
    sessionCount += 1;
    if (volume !== null) {
      hasWeightReps = true;
      bucket.volumeKg += volume;
    }
  }
  return {
    buckets,
    totalKg: buckets.reduce((sum, b) => sum + b.volumeKg, 0),
    hasWeightReps,
    sessionCount,
  };
}

export interface ExerciseVolume {
  exerciseId: UUID;
  volumeKg: number;
}

/**
 * 운동별 볼륨 합 (T7 2.2절, 4.3.1절 #5). `WEIGHT_REPS` 운동만, 볼륨 0인 운동은 빼고
 * 볼륨 내림차순, 같으면 이름 오름차순(이름이 없으면 id). 기간은 호출하는 쪽에서 세션을 미리 거른다.
 */
export function exerciseVolumes(
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
  exercises: StatsExerciseLookup,
): ExerciseVolume[] {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const totals = new Map<UUID, number>();
  for (const set of sets) {
    const session = sessionById.get(set.sessionId);
    if (session === undefined || !isAggregatedSet(set, session)) continue;
    if (exercises.get(set.exerciseId)?.trackingType !== 'WEIGHT_REPS') continue;
    totals.set(set.exerciseId, (totals.get(set.exerciseId) ?? 0) + setVolume(set, 'WEIGHT_REPS'));
  }

  const nameOf = (id: UUID) => exercises.get(id)?.name ?? id;
  return [...totals]
    .filter(([, volumeKg]) => volumeKg > 0)
    .map(([exerciseId, volumeKg]) => ({ exerciseId, volumeKg }))
    .sort(
      (a, b) =>
        b.volumeKg - a.volumeKg || nameOf(a.exerciseId).localeCompare(nameOf(b.exerciseId), 'ko'),
    );
}
