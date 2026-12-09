// 통계 기간 필터와 버킷 (T7 2.5절, 3.1절)
// 경계는 기기 로컬 시간대로 계산한다. 서머타임에서 어긋나지 않게 밀리초를 더하지 않고 date-fns로 옮긴다.
import {
  addMonths,
  addWeeks,
  differenceInCalendarWeeks,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { toLocalDate, WEEK_STARTS_ON } from '../date';
import type { IsoDateTime, LocalDate } from '../types';

export const STATS_RANGES = ['4w', '12w', '1y', 'all'] as const;
export type StatsRange = (typeof STATS_RANGES)[number];

/** 기본 기간 (T7 3.1절) */
export const DEFAULT_STATS_RANGE: StatsRange = '12w';

/** `all`에서 주 버킷을 쓰는 최대 주 수. 넘으면 월 버킷 (T7 3.1절) */
export const ALL_RANGE_MAX_WEEKS = 12;

export type BucketUnit = 'week' | 'month';

export interface StatsBucket {
  /** 버킷 시작 로컬 날짜(주의 월요일 또는 달의 1일) */
  key: LocalDate;
  start: Date;
  endExclusive: Date;
}

export interface ResolvedRange {
  range: StatsRange;
  /** 로컬 자정 */
  start: Date;
  /** 포함하지 않는 끝. 로컬 자정 */
  endExclusive: Date;
  bucket: BucketUnit;
  /** 시간 순서 */
  buckets: StatsBucket[];
}

export function isStatsRange(value: unknown): value is StatsRange {
  return typeof value === 'string' && (STATS_RANGES as readonly string[]).includes(value);
}

/** URL 값 → 기간. 잘못된 값이면 기본값 `12w` (T7 3.1절) */
export function parseStatsRange(value: string | null | undefined): StatsRange {
  return isStatsRange(value) ? value : DEFAULT_STATS_RANGE;
}

function weekStart(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: WEEK_STARTS_ON });
}

function makeBuckets(start: Date, endExclusive: Date, unit: BucketUnit): StatsBucket[] {
  const next = unit === 'week' ? (d: Date) => addWeeks(d, 1) : (d: Date) => addMonths(d, 1);
  const buckets: StatsBucket[] = [];
  for (let cursor = start; cursor < endExclusive; cursor = next(cursor)) {
    buckets.push({ key: toLocalDate(cursor), start: cursor, endExclusive: next(cursor) });
  }
  return buckets;
}

function weekRange(range: StatsRange, start: Date, endExclusive: Date): ResolvedRange {
  return {
    range,
    start,
    endExclusive,
    bucket: 'week',
    buckets: makeBuckets(start, endExclusive, 'week'),
  };
}

function monthRange(range: StatsRange, start: Date, endExclusive: Date): ResolvedRange {
  return {
    range,
    start,
    endExclusive,
    bucket: 'month',
    buckets: makeBuckets(start, endExclusive, 'month'),
  };
}

/**
 * 기간 필터의 시작·끝·버킷 (T7 3.1절).
 * - `4w`·`12w`: 이번 주 월요일 − (N−1)주 ~ 다음 주 월요일, 주 버킷
 * - `1y`: 이번 달 1일 − 11개월 ~ 다음 달 1일, 월 버킷 12개
 * - `all`: 첫 집계 대상 세션의 주부터 이번 주까지 12주 이하면 주 버킷, 넘으면 첫 세션의 달부터 월 버킷.
 *   세션이 없으면(`firstStartedAt` 없음) 이번 주 하나
 */
export function resolveRange(
  range: StatsRange,
  now: Date,
  firstStartedAt?: Date | IsoDateTime | null,
): ResolvedRange {
  const thisWeek = weekStart(now);
  const nextWeek = addWeeks(thisWeek, 1);
  switch (range) {
    case '4w':
      return weekRange(range, addWeeks(thisWeek, -3), nextWeek);
    case '12w':
      return weekRange(range, addWeeks(thisWeek, -11), nextWeek);
    case '1y': {
      const thisMonth = startOfMonth(now);
      return monthRange(range, addMonths(thisMonth, -11), addMonths(thisMonth, 1));
    }
    case 'all': {
      if (firstStartedAt === undefined || firstStartedAt === null) {
        return weekRange(range, thisWeek, nextWeek);
      }
      const first = new Date(firstStartedAt);
      // 첫 세션이 미래(시계가 되돌려짐)여도 이번 주까지는 보여 준다.
      const firstWeek = first < thisWeek ? weekStart(first) : thisWeek;
      const weeks =
        differenceInCalendarWeeks(thisWeek, firstWeek, { weekStartsOn: WEEK_STARTS_ON }) + 1;
      if (weeks <= ALL_RANGE_MAX_WEEKS) return weekRange(range, firstWeek, nextWeek);
      return monthRange(range, startOfMonth(first), addMonths(startOfMonth(now), 1));
    }
  }
}

/** Repository `startedAt` 범위 조회용 UTC ISO 경계 (T7 2.5절, `from` 포함·`to` 미포함) */
export function toStartedAtRange(range: Pick<ResolvedRange, 'start' | 'endExclusive'>): {
  from: IsoDateTime;
  to: IsoDateTime;
} {
  return { from: range.start.toISOString(), to: range.endExclusive.toISOString() };
}

/** 시각이 기간 안인지. 세션은 `startedAt` 하나로만 기간에 속한다 (T7 2.5절) */
export function isInRange(
  at: Date | IsoDateTime,
  range: Pick<ResolvedRange, 'start' | 'endExclusive'>,
): boolean {
  const ms = new Date(at).getTime();
  return ms >= range.start.getTime() && ms < range.endExclusive.getTime();
}

/** 시각이 속한 버킷의 위치. 기간 밖이면 -1 */
export function bucketIndexOf(buckets: readonly StatsBucket[], at: Date | IsoDateTime): number {
  const ms = new Date(at).getTime();
  return buckets.findIndex((b) => ms >= b.start.getTime() && ms < b.endExclusive.getTime());
}
