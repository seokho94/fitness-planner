import { describe, expect, it } from 'vitest';
import { toLocalDate } from '../date';
import {
  bucketIndexOf,
  isInRange,
  parseStatsRange,
  resolveRange,
  toStartedAtRange,
  type ResolvedRange,
} from './range';

// vitest.config.ts가 TZ=Asia/Seoul로 고정한다.
const TODAY = new Date('2026-10-01T03:00:00.000Z'); // 10/1(목) 12:00 KST

function span(r: ResolvedRange) {
  return {
    start: toLocalDate(r.start),
    endExclusive: toLocalDate(r.endExclusive),
    bucket: r.bucket,
    keys: r.buckets.map((b) => b.key),
  };
}

describe('resolveRange (T7 3.1절)', () => {
  it('4w: 9/7(월) ~ 10/4(일), 주 버킷 4개', () => {
    expect(span(resolveRange('4w', TODAY))).toEqual({
      start: '2026-09-07',
      endExclusive: '2026-10-05',
      bucket: 'week',
      keys: ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'],
    });
  });

  it('12w: 7/13(월) ~ 10/4(일), 주 버킷 12개', () => {
    const r = span(resolveRange('12w', TODAY));
    expect(r.start).toBe('2026-07-13');
    expect(r.endExclusive).toBe('2026-10-05');
    expect(r.keys).toHaveLength(12);
    expect(r.keys.at(-1)).toBe('2026-09-28');
  });

  it('1y: 2026-10-02 기준 2025-11-01 ~ 2026-10-31, 월 버킷 12개', () => {
    const r = resolveRange('1y', new Date('2026-10-02T03:00:00.000Z'));
    expect(span(r)).toEqual({
      start: '2025-11-01',
      endExclusive: '2026-11-01',
      bucket: 'month',
      keys: [
        '2025-11-01',
        '2025-12-01',
        '2026-01-01',
        '2026-02-01',
        '2026-03-01',
        '2026-04-01',
        '2026-05-01',
        '2026-06-01',
        '2026-07-01',
        '2026-08-01',
        '2026-09-01',
        '2026-10-01',
      ],
    });
    // 마지막 포함일은 10/31
    expect(toLocalDate(new Date(r.endExclusive.getTime() - 1))).toBe('2026-10-31');
  });

  it('경계는 로컬 자정이다(UTC 15:00)', () => {
    const { from, to } = toStartedAtRange(resolveRange('4w', TODAY));
    expect(from).toBe('2026-09-06T15:00:00.000Z');
    expect(to).toBe('2026-10-04T15:00:00.000Z');
  });

  describe('all', () => {
    it('첫 세션 주부터 12주 이하면 주 버킷', () => {
      const r = span(resolveRange('all', TODAY, '2026-09-27T13:00:00.000Z'));
      expect(r).toEqual({
        start: '2026-09-21',
        endExclusive: '2026-10-05',
        bucket: 'week',
        keys: ['2026-09-21', '2026-09-28'],
      });
    });

    it('정확히 12주면 주 버킷 12개', () => {
      const r = span(resolveRange('all', TODAY, '2026-07-13T00:00:00.000+09:00'));
      expect(r.bucket).toBe('week');
      expect(r.keys).toHaveLength(12);
    });

    it('12주를 넘으면 첫 세션 달부터 월 버킷', () => {
      const r = span(resolveRange('all', TODAY, '2026-07-12T23:00:00.000+09:00'));
      expect(r).toEqual({
        start: '2026-07-01',
        endExclusive: '2026-11-01',
        bucket: 'month',
        keys: ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01'],
      });
    });

    it('세션이 없으면 이번 주 하나', () => {
      expect(span(resolveRange('all', TODAY, null)).keys).toEqual(['2026-09-28']);
    });
  });
});

describe('기간 귀속 (T7 2.5절)', () => {
  const r = resolveRange('4w', TODAY);

  it('일요일 밤 세션은 그 주에 속한다', () => {
    expect(r.buckets[bucketIndexOf(r.buckets, '2026-09-27T13:00:00.000Z')]!.key).toBe('2026-09-21');
  });

  it('UTC 일요일이어도 로컬 월요일이면 다음 주다', () => {
    const next = resolveRange('4w', new Date('2026-10-05T03:00:00.000Z'));
    expect(next.buckets[bucketIndexOf(next.buckets, '2026-10-04T22:30:00.000Z')]!.key).toBe(
      '2026-10-05',
    );
    expect(isInRange('2026-10-04T22:30:00.000Z', r)).toBe(false);
  });

  it('기간 밖이면 -1', () => {
    expect(bucketIndexOf(r.buckets, '2026-09-06T14:59:59.999Z')).toBe(-1);
    expect(bucketIndexOf(r.buckets, '2026-09-06T15:00:00.000Z')).toBe(0);
  });
});

describe('parseStatsRange', () => {
  it('잘못된 값은 12w', () => {
    expect(parseStatsRange('1y')).toBe('1y');
    expect(parseStatsRange('2w')).toBe('12w');
    expect(parseStatsRange(null)).toBe('12w');
  });
});
