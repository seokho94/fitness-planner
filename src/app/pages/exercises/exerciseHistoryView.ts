// S-03 추이·기록 영역의 표시 값 (T7 4.2절, 7.3~7.5절). 계산은 domain/stats, 여기서는 화면용으로 옮기기만 한다.
import { addDays } from 'date-fns';
import { ONE_REP_MAX_MAX_REPS } from '@/domain/calc';
import { toLocalDate } from '@/domain/date';
import type { TrackingType } from '@/domain/enums';
import {
  formatDateRange,
  formatMonthTitle,
  formatOneRepMax,
  formatReps,
  formatSetSummary,
  formatTimer,
  formatVolume,
} from '@/domain/format';
import {
  bucketIndexOf,
  isTotalMetric,
  type ExerciseMetric,
  type ExerciseSessionRecord,
  type ResolvedRange,
  type TrendPoint,
} from '@/domain/stats';
import type { WorkoutSet } from '@/domain/types';
import type { BucketDatum, ChartMetric, SessionDatum } from '@/ui/charts';
import { HISTORY_TEXTS as T } from './exerciseHistoryTexts';

/** 선 차트(C-3)로 그리는 지표 */
export type LineMetric = 'e1rm' | 'maxReps' | 'maxDuration';

export function isLineMetric(metric: ExerciseMetric): metric is LineMetric {
  return !isTotalMetric(metric);
}

export const CHART_METRIC: Record<ExerciseMetric, ChartMetric> = {
  e1rm: 'oneRm',
  volume: 'volume',
  maxReps: 'maxReps',
  totalReps: 'totalReps',
  maxDuration: 'maxDuration',
  totalDuration: 'totalDuration',
};

/** 지표 값 형식 (IA 5.1·5.3절) */
export function formatMetricValue(metric: ExerciseMetric, value: number | null): string {
  switch (metric) {
    case 'e1rm':
      return formatOneRepMax(value);
    case 'volume':
      return formatVolume(value);
    case 'maxReps':
    case 'totalReps':
      return formatReps(value);
    case 'maxDuration':
    case 'totalDuration':
      return formatTimer(value);
  }
}

/** 요약 줄 오른쪽 라벨 (T7 4.2.1절 #4, 4.2.2절) */
export function summaryBestLabel(metric: ExerciseMetric): string {
  if (isTotalMetric(metric)) return T.periodTotal;
  return metric === 'maxDuration' ? T.periodLongest : T.periodBest;
}

export function toSessionData(points: readonly TrendPoint[]): SessionDatum[] {
  return points.map((p) => ({
    sessionId: p.sessionId,
    t: new Date(p.startedAt).getTime(),
    value: p.value,
    basis:
      p.basisSet && p.basisSet.weight !== null && p.basisSet.reps !== null
        ? { weight: p.basisSet.weight, reps: p.basisSet.reps }
        : undefined,
  }));
}

/** C-4 막대를 버킷으로 묶는지. `4w`·`12w`는 세션당 막대, `1y`·`all`은 버킷 합계 (T7 7.3절) */
export function usesBuckets(range: ResolvedRange): boolean {
  return range.range === '1y' || range.range === 'all';
}

/** 기간 버킷별 합계. 빈 버킷도 0으로 넣는다 (T7 7.5절) */
export function toBucketData(points: readonly TrendPoint[], range: ResolvedRange): BucketDatum[] {
  const data: BucketDatum[] = range.buckets.map((b) => ({
    key: b.key,
    start: b.key,
    endInclusive: toLocalDate(addDays(b.endExclusive, -1)),
    value: 0,
    sessionCount: 0,
  }));
  for (const point of points) {
    const index = bucketIndexOf(range.buckets, point.startedAt);
    if (index < 0) continue;
    data[index].value += point.value;
    data[index].sessionCount += 1;
  }
  return data;
}

export interface TableRow {
  key: string;
  date: string;
  value: string;
  /** 1RM 근거 세트(`e1rm`만) */
  basis?: string;
}

/** `표로 보기`: 차트와 같은 데이터 (T7 4.2.1절 #6) */
export function toTableRows(
  metric: ExerciseMetric,
  points: readonly TrendPoint[],
  range: ResolvedRange,
  formatSessionDate: (point: TrendPoint) => string,
): TableRow[] {
  if (!isLineMetric(metric) && usesBuckets(range)) {
    return toBucketData(points, range).map((b) => ({
      key: b.key,
      date:
        range.bucket === 'month'
          ? formatMonthTitle(b.start)
          : formatDateRange(b.start, b.endInclusive),
      value: formatMetricValue(metric, b.value),
    }));
  }
  return points.map((p) => ({
    key: p.sessionId,
    date: formatSessionDate(p),
    value: formatMetricValue(metric, p.value),
    basis:
      metric === 'e1rm' && p.basisSet
        ? formatSetSummary(p.basisSet.weight, p.basisSet.reps)
        : undefined,
  }));
}

/** 세트 값 (`60 kg × 10회`, `10회`, `01:00`) */
export function formatSetValue(set: WorkoutSet, trackingType: TrackingType): string {
  switch (trackingType) {
    case 'WEIGHT_REPS':
      return formatSetSummary(set.weight, set.reps);
    case 'REPS_ONLY':
      return formatReps(set.reps);
    case 'DURATION':
      return formatTimer(set.durationSec);
  }
}

export interface SetRowView {
  key: string;
  /** `NORMAL` 세트는 1부터, `WARMUP`은 `W` (T7 2.7절) */
  mark: string;
  value: string;
  /** 오른쪽 칸. `WEIGHT_REPS`는 세트 1RM, 집계 제외 세트는 `집계 제외` */
  aside?: string;
  /** 행 아래 보조 문구. 그 세션에서 처음 한 번만 */
  note?: string;
}

/** 세션 기록의 세트 행 (T7 4.2.1절 #9) */
export function toSetRows(record: ExerciseSessionRecord, trackingType: TrackingType): SetRowView[] {
  let order = 0;
  const shown = new Set<string>();
  return record.sets.map(({ set, countable, oneRepMax }) => {
    const mark = set.setType === 'WARMUP' ? T.warmupMark : String(++order);
    const row: SetRowView = { key: set.id, mark, value: formatSetValue(set, trackingType) };
    if (!countable) {
      row.aside = T.excluded;
      return row;
    }
    if (trackingType !== 'WEIGHT_REPS') return row;
    row.aside = `1RM ${formatOneRepMax(oneRepMax)}`;
    if (oneRepMax === null) {
      const note =
        set.weight === 0
          ? T.zeroKgNote
          : (set.reps ?? 0) > ONE_REP_MAX_MAX_REPS
            ? T.overRepsNote
            : undefined;
      if (note && !shown.has(note)) {
        shown.add(note);
        row.note = note;
      }
    }
    return row;
  });
}

/** 세션 끝 줄 (T7 4.2.1절 #9, 4.2.2절 #3) */
export function sessionFooter(
  record: ExerciseSessionRecord,
  trackingType: TrackingType,
): [string, string] {
  switch (trackingType) {
    case 'WEIGHT_REPS':
      return [
        `볼륨 ${formatVolume(record.volumeKg)}`,
        `추정 1RM ${formatOneRepMax(record.oneRepMax)}`,
      ];
    case 'REPS_ONLY':
      return [`총 ${formatReps(record.totalReps)}`, `최고 ${formatReps(record.maxReps)}`];
    case 'DURATION':
      return [
        `총 ${formatTimer(record.totalDurationSec)}`,
        `최장 ${formatTimer(record.maxDurationSec)}`,
      ];
  }
}
