// S-14 체성분 추이 (T8 5.1.2절, F-BM-03). 기간·지표 해석, 그래프 점, 기간 변화량.
import { differenceInCalendarDays, subMonths, subYears } from 'date-fns';
import { bodyFatMassKg } from './calc';
import { parseLocalDate, toLocalDate } from './date';
import type { BodyMeasurement, LocalDate, UUID } from './types';

export const BODY_RANGES = ['1m', '3m', '1y', 'all'] as const;
export type BodyRange = (typeof BODY_RANGES)[number];
export const DEFAULT_BODY_RANGE: BodyRange = '3m';

export const BODY_METRICS = ['weight', 'composition', 'fatPercent'] as const;
export type BodyMetric = (typeof BODY_METRICS)[number];
export const DEFAULT_BODY_METRIC: BodyMetric = 'weight';

/** 그래프 계열. `composition`은 체중·골격근량·체지방량 3계열을 같은 kg 축에 그린다 */
export type BodySeries = 'weight' | 'muscle' | 'fatMass' | 'fatPct';

export const SERIES_BY_METRIC: Record<BodyMetric, readonly BodySeries[]> = {
  weight: ['weight'],
  composition: ['weight', 'muscle', 'fatMass'],
  fatPercent: ['fatPct'],
};

export function isBodyRange(value: unknown): value is BodyRange {
  return typeof value === 'string' && (BODY_RANGES as readonly string[]).includes(value);
}

export function isBodyMetric(value: unknown): value is BodyMetric {
  return typeof value === 'string' && (BODY_METRICS as readonly string[]).includes(value);
}

/** URL 값 → 기간. 알 수 없는 값이면 기본 `3m` (T8 5.1절) */
export function parseBodyRange(value: string | null | undefined): BodyRange {
  return isBodyRange(value) ? value : DEFAULT_BODY_RANGE;
}

/** URL 값 → 지표. 알 수 없는 값이면 기본 `weight` (T8 5.1절) */
export function parseBodyMetric(value: string | null | undefined): BodyMetric {
  return isBodyMetric(value) ? value : DEFAULT_BODY_METRIC;
}

export interface BodyPeriod {
  range: BodyRange;
  /** 시작일(포함) */
  start: LocalDate;
  /** 오늘(포함) */
  end: LocalDate;
}

/**
 * 오늘 기준 롤링 기간 (T8 5.1.2절, I-22). `all`은 가장 이른 살아 있는 기록부터.
 * 기록이 없으면 `all`의 시작은 오늘이다.
 */
export function resolveBodyPeriod(
  range: BodyRange,
  today: LocalDate,
  firstMeasuredOn: LocalDate | null,
): BodyPeriod {
  const now = parseLocalDate(today);
  let start: LocalDate;
  switch (range) {
    case '1m':
      start = toLocalDate(subMonths(now, 1));
      break;
    case '3m':
      start = toLocalDate(subMonths(now, 3));
      break;
    case '1y':
      start = toLocalDate(subYears(now, 1));
      break;
    case 'all':
      start = firstMeasuredOn !== null && firstMeasuredOn < today ? firstMeasuredOn : today;
      break;
  }
  return { range, start, end: today };
}

export function isInBodyPeriod(measuredOn: LocalDate, period: BodyPeriod): boolean {
  return measuredOn >= period.start && measuredOn <= period.end;
}

/** 기간 길이(일). 시작일과 오늘을 모두 센다 */
export function bodyPeriodDays(period: BodyPeriod): number {
  return differenceInCalendarDays(parseLocalDate(period.end), parseLocalDate(period.start)) + 1;
}

/** 그래프 점 하나 = 측정 1건. 빠진 항목은 `null`로 두고 보간하지 않는다 (T8 5.1.2절) */
export interface BodyTrendPoint {
  id: UUID;
  measuredOn: LocalDate;
  /** 로컬 자정 ms. 시간 축 X값 */
  t: number;
  weight: number;
  muscle: number | null;
  fatMass: number | null;
  fatPct: number | null;
}

/** 기간 안 기록만 `measuredOn` 오름차순 점으로 바꾼다. 체지방량은 4장 계산값 */
export function toBodyTrendPoints(
  measurements: readonly BodyMeasurement[],
  period: BodyPeriod,
): BodyTrendPoint[] {
  return measurements
    .filter((m) => m.deletedAt === null && isInBodyPeriod(m.measuredOn, period))
    .sort((a, b) => (a.measuredOn < b.measuredOn ? -1 : a.measuredOn > b.measuredOn ? 1 : 0))
    .map((m) => ({
      id: m.id,
      measuredOn: m.measuredOn,
      t: parseLocalDate(m.measuredOn).getTime(),
      weight: m.weightKg,
      muscle: m.skeletalMuscleKg,
      fatMass: bodyFatMassKg(m),
      fatPct: m.bodyFatPercent,
    }));
}

export interface SeriesValue {
  measuredOn: LocalDate;
  value: number;
}

/** 그 계열에 값이 있는 점만 */
export function seriesValues(points: readonly BodyTrendPoint[], series: BodySeries): SeriesValue[] {
  return points.flatMap((p) => {
    const value = p[series];
    return value === null ? [] : [{ measuredOn: p.measuredOn, value }];
  });
}

export interface SeriesSummary {
  /** 기간 안 첫 값. 값이 없으면 `null` */
  first: SeriesValue | null;
  /** 기간 안 가장 최근 값 */
  latest: SeriesValue | null;
  /** 마지막 값 − 첫 값(반올림 전). 값이 1개 이하이면 `null` */
  change: number | null;
  count: number;
}

/** 소수 뺄셈의 부동소수 오차를 지운다. 73.95 − 72.4가 1.5499…로 나와 표시 반올림이 1.5가 되지 않게 한다 */
function subtract(a: number, b: number): number {
  return Math.round((a - b) * 1e6) / 1e6;
}

/** 기간 변화량 (T8 5.1.2절). 값이 빠진 날은 건너뛴다. 반올림은 표시할 때만 한다 */
export function seriesSummary(
  points: readonly BodyTrendPoint[],
  series: BodySeries,
): SeriesSummary {
  const values = seriesValues(points, series);
  const first = values[0] ?? null;
  const latest = values.at(-1) ?? null;
  const change = values.length >= 2 && first && latest ? subtract(latest.value, first.value) : null;
  return { first, latest, change, count: values.length };
}

/**
 * Y축 범위: 표시 계열 값의 [최솟값 − 1, 최댓값 + 1]을 정수로 내림·올림 (T8 5.1.2절). 0부터 시작하지 않는다.
 * 값이 없으면 `null`.
 */
export function bodyYDomain(
  points: readonly BodyTrendPoint[],
  series: readonly BodySeries[],
): [number, number] | null {
  const values = series.flatMap((s) => seriesValues(points, s).map((v) => v.value));
  if (values.length === 0) return null;
  return [Math.floor(Math.min(...values) - 1), Math.ceil(Math.max(...values) + 1)];
}
