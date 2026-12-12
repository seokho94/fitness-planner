// 계산 규칙 (T1 5장). 모든 값은 저장하지 않고 WorkoutSet에서 계산한다.
// 계산 중에는 반올림하지 않는다. 반올림은 표시할 때만 한다(T1 1.2절, format.ts).
import type { MuscleGroup, TrackingType } from './enums';
import type { BodyMeasurement, Exercise, UUID, WorkoutSession, WorkoutSet } from './types';

/** 계산에 필요한 운동 정보. 삭제된 운동도 과거 기록 집계에 쓰이므로 함께 넣는다. */
export type ExerciseInfo = Pick<Exercise, 'trackingType' | 'primaryMuscle'>;
export type ExerciseLookup = ReadonlyMap<UUID, ExerciseInfo>;

/** 1RM 계산에 넣는 최대 횟수 (Q-2 확정: 12회 초과 제외) */
export const ONE_REP_MAX_MAX_REPS = 12;

/** 집계 대상 세션: 살아 있는 `COMPLETED` 세션 (T1 5장) */
export function isAggregatedSession(session: WorkoutSession): boolean {
  return session.deletedAt === null && session.status === 'COMPLETED';
}

/**
 * 집계 대상 세트 (T1 5장): 살아 있고 완료된 `NORMAL` 세트이며,
 * 소속 세션이 살아 있는 `COMPLETED` 세션이다.
 */
export function isAggregatedSet(set: WorkoutSet, session: WorkoutSession): boolean {
  return (
    set.sessionId === session.id &&
    set.deletedAt === null &&
    set.isCompleted &&
    set.setType === 'NORMAL' &&
    isAggregatedSession(session)
  );
}

/** 세션의 집계 대상 세트만 고른다. */
export function aggregatedSetsOf(
  session: WorkoutSession,
  sets: readonly WorkoutSet[],
): WorkoutSet[] {
  return sets.filter((set) => isAggregatedSet(set, session));
}

function trackingTypeOf(set: WorkoutSet, exercises: ExerciseLookup): TrackingType | undefined {
  return exercises.get(set.exerciseId)?.trackingType;
}

/** 세트 볼륨(kg) = weight × reps. `WEIGHT_REPS`가 아니거나 값이 없으면 0 (T1 5.1절) */
export function setVolume(set: WorkoutSet, trackingType: TrackingType): number {
  if (trackingType !== 'WEIGHT_REPS' || set.weight === null || set.reps === null) return 0;
  return set.weight * set.reps;
}

export interface SessionSummary {
  /** 세트 수 `|S|` (유형 무관) */
  setCount: number;
  /** 볼륨(kg) `Σ weight × reps` — `WEIGHT_REPS`만 */
  volumeKg: number;
  /** 볼륨에 들어간 `WEIGHT_REPS` 세트 수. 0이면 볼륨 줄을 숨긴다 */
  weightRepsSetCount: number;
  /** 총 횟수 `Σ reps` — `REPS_ONLY`만 */
  totalReps: number;
  /** 총 횟수에 들어간 `REPS_ONLY` 세트 수. 0이면 총 횟수 줄을 숨긴다 */
  repsOnlySetCount: number;
  /** 총 운동 시간(초) `Σ durationSec` — `DURATION`만 */
  totalDurationSec: number;
  /** 총 운동 시간에 들어간 `DURATION` 세트 수. 0이면 총 운동 시간 줄을 숨긴다 */
  durationSetCount: number;
  /** 세션 시간(초) `endedAt − startedAt`. `endedAt`이 없으면 `null` */
  sessionDurationSec: number | null;
}

/** 세션 시간(초) = `endedAt − startedAt` (T1 2.5절). 반올림하지 않는다. */
export function sessionDurationSec(session: WorkoutSession): number | null {
  if (session.endedAt === null) return null;
  return (Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 1000;
}

/**
 * 세션 요약 지표 (T1 5.1절). `sets`에 다른 세션의 세트가 섞여 있어도 그 세션 것만 쓴다.
 * 운동 정보를 찾을 수 없는 세트는 세트 수에만 들어간다.
 */
export function sessionSummary(
  session: WorkoutSession,
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): SessionSummary {
  const summary: SessionSummary = {
    setCount: 0,
    volumeKg: 0,
    weightRepsSetCount: 0,
    totalReps: 0,
    repsOnlySetCount: 0,
    totalDurationSec: 0,
    durationSetCount: 0,
    sessionDurationSec: sessionDurationSec(session),
  };

  for (const set of aggregatedSetsOf(session, sets)) {
    summary.setCount += 1;
    switch (trackingTypeOf(set, exercises)) {
      case 'WEIGHT_REPS':
        summary.weightRepsSetCount += 1;
        summary.volumeKg += setVolume(set, 'WEIGHT_REPS');
        break;
      case 'REPS_ONLY':
        summary.repsOnlySetCount += 1;
        summary.totalReps += set.reps ?? 0;
        break;
      case 'DURATION':
        summary.durationSetCount += 1;
        summary.totalDurationSec += set.durationSec ?? 0;
        break;
      default:
        break;
    }
  }
  return summary;
}

/**
 * 추정 1RM (Epley, T1 5.2절). 1회는 중량 그대로, 2~12회는 `weight × (1 + reps / 30)`.
 * 0kg 이하, 12회 초과, 값이 없으면 `null`(계산 제외).
 */
export function estimateOneRepMax(weight: number | null, reps: number | null): number | null {
  if (weight === null || reps === null) return null;
  if (weight <= 0 || reps < 1 || reps > ONE_REP_MAX_MAX_REPS) return null;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/**
 * 세션별 운동별 추정 1RM = 그 세션에서 그 운동의 세트별 1RM 최댓값 (T1 5.2절).
 * 대상 세트가 없는 운동은 결과에 넣지 않는다.
 */
export function sessionOneRepMaxes(
  session: WorkoutSession,
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): Map<UUID, number> {
  const result = new Map<UUID, number>();
  for (const set of aggregatedSetsOf(session, sets)) {
    if (trackingTypeOf(set, exercises) !== 'WEIGHT_REPS') continue;
    const oneRepMax = estimateOneRepMax(set.weight, set.reps);
    if (oneRepMax === null) continue;
    const prev = result.get(set.exerciseId);
    if (prev === undefined || oneRepMax > prev) result.set(set.exerciseId, oneRepMax);
  }
  return result;
}

/** 세션에서 한 운동의 추정 1RM. 대상 세트가 없으면 `null`(그래프에 점을 찍지 않음). */
export function sessionOneRepMax(
  session: WorkoutSession,
  sets: readonly WorkoutSet[],
  exerciseId: UUID,
  exercises: ExerciseLookup,
): number | null {
  return sessionOneRepMaxes(session, sets, exercises).get(exerciseId) ?? null;
}

export interface MuscleFrequency {
  /** 집계 대상 세트 수 */
  sets: number;
  /** 횟수 합 (`WEIGHT_REPS`, `REPS_ONLY`만) */
  reps: number;
}

/**
 * 부위별 빈도 (T1 5.3절, Q-1 확정). 집계 대상 세트 1개당 주 부위(`primaryMuscle`)에만 +1.
 * 기간 필터는 호출하는 쪽에서 세션 날짜로 미리 거른다.
 */
export function muscleFrequency(
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): Map<MuscleGroup, MuscleFrequency> {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const result = new Map<MuscleGroup, MuscleFrequency>();

  for (const set of sets) {
    const session = sessionById.get(set.sessionId);
    if (session === undefined || !isAggregatedSet(set, session)) continue;
    const exercise = exercises.get(set.exerciseId);
    if (exercise === undefined) continue;

    const entry = result.get(exercise.primaryMuscle) ?? { sets: 0, reps: 0 };
    entry.sets += 1;
    if (exercise.trackingType !== 'DURATION') entry.reps += set.reps ?? 0;
    result.set(exercise.primaryMuscle, entry);
  }
  return result;
}

/** 체지방량(kg) = weightKg × bodyFatPercent / 100. 체지방률이 없으면 `null` (T1 5.4절) */
export function bodyFatMassKg(
  measurement: Pick<BodyMeasurement, 'weightKg' | 'bodyFatPercent'>,
): number | null {
  if (measurement.bodyFatPercent === null) return null;
  return (measurement.weightKg * measurement.bodyFatPercent) / 100;
}
