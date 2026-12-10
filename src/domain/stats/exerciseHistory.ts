// 운동별 기록 히스토리와 지표 추이 (T7 1.3절, 2.3·2.4절, 4.2·4.4절)
import {
  estimateOneRepMax,
  isAggregatedSession,
  isAggregatedSet,
  setVolume,
  type ExerciseLookup,
} from '../calc';
import { sessionLocalDate } from '../date';
import type { TrackingType } from '../enums';
import type { IsoDateTime, LocalDate, UUID, WorkoutSession, WorkoutSet } from '../types';
import { isInRange, type ResolvedRange } from './range';
import { groupSetsBySession } from './volume';

/** S-03 지표 (`?metric=`, T7 4.2절) */
export type ExerciseMetric =
  'e1rm' | 'volume' | 'maxReps' | 'totalReps' | 'maxDuration' | 'totalDuration';

/** 기록 유형별 [대표 지표(기본), 보조 지표] (T7 1.3절) */
export const METRICS_BY_TRACKING_TYPE: Readonly<
  Record<TrackingType, readonly [ExerciseMetric, ExerciseMetric]>
> = {
  WEIGHT_REPS: ['e1rm', 'volume'],
  REPS_ONLY: ['maxReps', 'totalReps'],
  DURATION: ['maxDuration', 'totalDuration'],
};

/** URL 값 → 지표. 기록 유형과 맞지 않으면 그 유형의 기본 지표 (T7 4.2.2절) */
export function parseExerciseMetric(
  value: string | null | undefined,
  trackingType: TrackingType,
): ExerciseMetric {
  const metrics = METRICS_BY_TRACKING_TYPE[trackingType];
  return (metrics as readonly string[]).includes(value ?? '')
    ? (value as ExerciseMetric)
    : metrics[0];
}

/** 합계 지표인지. 요약이 `기간 최고` 대신 `기간 합계`다 (T7 4.2.1절 #4) */
export function isTotalMetric(metric: ExerciseMetric): boolean {
  return metric === 'volume' || metric === 'totalReps' || metric === 'totalDuration';
}

export interface HistorySetRow {
  set: WorkoutSet;
  /** 집계 대상 세트인지. `WARMUP`은 `false`(`집계 제외`, T7 2.7절) */
  countable: boolean;
  /** 세트 1RM. 대상이 아니면(`WEIGHT_REPS` 아님, 12회 초과, 0kg, 집계 제외) `null` */
  oneRepMax: number | null;
}

export interface ExerciseSessionRecord {
  session: WorkoutSession;
  /** 세션 날짜(`startedAt` 로컬) */
  localDate: LocalDate;
  /** 그 세션에서 이 운동의 살아 있는 완료 세트, `setOrder` 오름차순 */
  sets: HistorySetRow[];
  /** 이 운동의 세션 볼륨. `WEIGHT_REPS`가 아니거나 집계 대상 세트가 없으면 `null` */
  volumeKg: number | null;
  /** 세션 1RM = 세트 1RM 최댓값. 대상 세트가 없으면 `null`(점 없음, T7 2.3절) */
  oneRepMax: number | null;
  /** 세션 1RM의 근거 세트. 동률이면 `setOrder`가 가장 작은 세트 */
  oneRepMaxSet: WorkoutSet | null;
  /** 최고 횟수(`REPS_ONLY`). 집계 대상 세트가 없으면 `null` */
  maxReps: number | null;
  /** 총 횟수(`REPS_ONLY`). 없으면 0 */
  totalReps: number;
  /** 최장 시간(초, `DURATION`). 없으면 `null` */
  maxDurationSec: number | null;
  /** 총 시간(초, `DURATION`). 없으면 0 */
  totalDurationSec: number;
}

function maxOrNull(values: readonly number[]): number | null {
  return values.length === 0 ? null : Math.max(...values);
}

function buildRecord(
  session: WorkoutSession,
  exerciseSets: readonly WorkoutSet[],
  trackingType: TrackingType | undefined,
): ExerciseSessionRecord {
  const sorted = [...exerciseSets].sort((a, b) => a.setOrder - b.setOrder);
  const rows: HistorySetRow[] = sorted.map((set) => {
    const countable = isAggregatedSet(set, session);
    const oneRepMax =
      countable && trackingType === 'WEIGHT_REPS' ? estimateOneRepMax(set.weight, set.reps) : null;
    return { set, countable, oneRepMax };
  });
  const counted = rows.filter((row) => row.countable).map((row) => row.set);

  let oneRepMax: number | null = null;
  let oneRepMaxSet: WorkoutSet | null = null;
  for (const row of rows) {
    // setOrder 오름차순으로 돌며 더 클 때만 바꾸므로 동률이면 앞 세트가 근거다.
    if (row.oneRepMax !== null && (oneRepMax === null || row.oneRepMax > oneRepMax)) {
      oneRepMax = row.oneRepMax;
      oneRepMaxSet = row.set;
    }
  }

  const isWeight = trackingType === 'WEIGHT_REPS';
  const isReps = trackingType === 'REPS_ONLY';
  const isDuration = trackingType === 'DURATION';
  const reps = isReps ? counted.map((s) => s.reps ?? 0) : [];
  const durations = isDuration ? counted.map((s) => s.durationSec ?? 0) : [];

  return {
    session,
    localDate: sessionLocalDate(session),
    sets: rows,
    volumeKg:
      isWeight && counted.length > 0
        ? counted.reduce((sum, set) => sum + setVolume(set, 'WEIGHT_REPS'), 0)
        : null,
    oneRepMax,
    oneRepMaxSet,
    maxReps: maxOrNull(reps),
    totalReps: reps.reduce((a, b) => a + b, 0),
    maxDurationSec: maxOrNull(durations),
    totalDurationSec: durations.reduce((a, b) => a + b, 0),
  };
}

/**
 * 운동별 기록 히스토리 (T7 4.2절 기록 목록). 이 운동의 살아 있는 완료 세트가 있는 집계 대상 세션을
 * `startedAt` 내림차순으로 묶는다. 진행 중·삭제된 세션과 삭제된 세트는 빠진다.
 * 기록 목록은 기간과 무관하다(T7 4.2.1절 #3).
 */
export function exerciseHistory(
  exerciseId: UUID,
  trackingType: TrackingType | undefined,
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
): ExerciseSessionRecord[] {
  const setsBySession = groupSetsBySession(
    sets.filter(
      (set) => set.exerciseId === exerciseId && set.deletedAt === null && set.isCompleted,
    ),
  );
  return sessions
    .filter((session) => isAggregatedSession(session) && setsBySession.has(session.id))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .map((session) => buildRecord(session, setsBySession.get(session.id)!, trackingType));
}

/** 세션 기록의 지표 값. 값이 없으면 `null`(점 없음) */
export function metricValue(record: ExerciseSessionRecord, metric: ExerciseMetric): number | null {
  switch (metric) {
    case 'e1rm':
      return record.oneRepMax;
    case 'volume':
      return record.volumeKg;
    case 'maxReps':
      return record.maxReps;
    case 'totalReps':
      return record.maxReps === null ? null : record.totalReps;
    case 'maxDuration':
      return record.maxDurationSec;
    case 'totalDuration':
      return record.maxDurationSec === null ? null : record.totalDurationSec;
  }
}

export interface TrendPoint {
  sessionId: UUID;
  startedAt: IsoDateTime;
  localDate: LocalDate;
  value: number;
  /** 1RM 근거 세트. `e1rm`에만 있다 */
  basisSet: WorkoutSet | null;
}

/** 지표 추이 점, `startedAt` 오름차순. `range`를 주면 기간 안 세션만 (T7 3.1절) */
export function exerciseTrend(
  records: readonly ExerciseSessionRecord[],
  metric: ExerciseMetric,
  range?: Pick<ResolvedRange, 'start' | 'endExclusive'>,
): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (const record of records) {
    if (range && !isInRange(record.session.startedAt, range)) continue;
    const value = metricValue(record, metric);
    if (value === null) continue;
    points.push({
      sessionId: record.session.id,
      startedAt: record.session.startedAt,
      localDate: record.localDate,
      value,
      basisSet: metric === 'e1rm' ? record.oneRepMaxSet : null,
    });
  }
  return points.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export interface TrendSummary {
  /** 기간 안 마지막 세션의 값 */
  latest: number | null;
  /** 기간 최고 */
  best: number | null;
  /** 기간 합계 */
  total: number;
}

/** 요약 줄 (T7 4.2.1절 #4, 4.4.1절 #2) */
export function trendSummary(points: readonly TrendPoint[]): TrendSummary {
  return {
    latest: points.at(-1)?.value ?? null,
    best: maxOrNull(points.map((p) => p.value)),
    total: points.reduce((sum, p) => sum + p.value, 0),
  };
}

export interface OneRepMaxCandidate {
  exerciseId: UUID;
  /** 1RM 대상 세트가 있는 마지막 세션의 `startedAt` */
  lastStartedAt: IsoDateTime;
}

/**
 * S-13 1RM 카드의 운동 후보 (T7 4.4.1절 #1). 1RM 대상 세트가 있는 `WEIGHT_REPS` 운동을
 * 마지막 기록이 최근인 순으로. 첫 항목이 기본 선택이다. 기간은 호출하는 쪽에서 세션을 미리 거른다.
 */
export function oneRepMaxCandidates(
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): OneRepMaxCandidate[] {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const last = new Map<UUID, IsoDateTime>();
  for (const set of sets) {
    const session = sessionById.get(set.sessionId);
    if (session === undefined || !isAggregatedSet(set, session)) continue;
    if (exercises.get(set.exerciseId)?.trackingType !== 'WEIGHT_REPS') continue;
    if (estimateOneRepMax(set.weight, set.reps) === null) continue;
    const prev = last.get(set.exerciseId);
    if (prev === undefined || session.startedAt > prev) last.set(set.exerciseId, session.startedAt);
  }
  return [...last]
    .map(([exerciseId, lastStartedAt]) => ({ exerciseId, lastStartedAt }))
    .sort(
      (a, b) =>
        b.lastStartedAt.localeCompare(a.lastStartedAt) || a.exerciseId.localeCompare(b.exerciseId),
    );
}
