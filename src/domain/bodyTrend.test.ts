import { describe, expect, it } from 'vitest';
import {
  bodyYDomain,
  parseBodyMetric,
  parseBodyRange,
  resolveBodyPeriod,
  seriesSummary,
  toBodyTrendPoints,
} from './bodyTrend';
import type { BodyMeasurement } from './types';

const TODAY = '2026-10-01';

function m(
  measuredOn: string,
  weightKg: number,
  bodyFatPercent: number | null = null,
): BodyMeasurement {
  return {
    id: measuredOn,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    deletedAt: null,
    measuredOn,
    weightKg,
    bodyFatPercent,
    skeletalMuscleKg: null,
    note: '',
  };
}

describe('URL 값 해석 (T8 5.1절)', () => {
  it('알 수 없는 값은 기본값 3m·weight', () => {
    expect(parseBodyRange(null)).toBe('3m');
    expect(parseBodyRange('2w')).toBe('3m');
    expect(parseBodyRange('1y')).toBe('1y');
    expect(parseBodyMetric('bmi')).toBe('weight');
    expect(parseBodyMetric('composition')).toBe('composition');
  });
});

describe('기간 (T8 5.1.2절, I-22)', () => {
  it('오늘 기준 롤링, 시작일과 오늘 포함', () => {
    expect(resolveBodyPeriod('1m', TODAY, null)).toEqual({
      range: '1m',
      start: '2026-09-01',
      end: TODAY,
    });
    expect(resolveBodyPeriod('3m', TODAY, null).start).toBe('2026-07-01');
    expect(resolveBodyPeriod('1y', TODAY, null).start).toBe('2025-10-01');
    expect(resolveBodyPeriod('all', TODAY, '2026-06-30').start).toBe('2026-06-30');
    expect(resolveBodyPeriod('all', TODAY, null).start).toBe(TODAY);
  });

  it('기간 밖·삭제된 기록은 점에서 빠지고 오름차순이다', () => {
    const period = resolveBodyPeriod('3m', TODAY, null);
    const rows = [m('2026-10-01', 72.4), m('2026-06-30', 74), m('2026-07-01', 73.6)];
    rows.push({ ...m('2026-08-01', 73), deletedAt: '2026-08-02T00:00:00.000Z' });
    expect(toBodyTrendPoints(rows, period).map((p) => p.measuredOn)).toEqual([
      '2026-07-01',
      '2026-10-01',
    ]);
  });
});

describe('기간 변화량 (T8 5.1.2절)', () => {
  const period = resolveBodyPeriod('3m', TODAY, null);

  it('73.95 → 72.4는 -1.55 (부동소수 오차 없이)', () => {
    const points = toBodyTrendPoints([m('2026-07-05', 73.95), m('2026-10-01', 72.4)], period);
    expect(seriesSummary(points, 'weight').change).toBe(-1.55);
  });

  it('값이 빠진 날은 건너뛰고, 값이 1개면 null', () => {
    const points = toBodyTrendPoints(
      [m('2026-08-01', 72, 20), m('2026-08-10', 71), m('2026-09-01', 70)],
      period,
    );
    const fat = seriesSummary(points, 'fatPct');
    expect(fat.count).toBe(1);
    expect(fat.change).toBeNull();
    expect(fat.latest).toEqual({ measuredOn: '2026-08-01', value: 20 });
  });

  it('Y축은 [최솟값 − 1, 최댓값 + 1]을 정수로 내림·올림', () => {
    const points = toBodyTrendPoints([m('2026-08-01', 72.4, 18.5), m('2026-09-01', 70.2)], period);
    expect(bodyYDomain(points, ['weight'])).toEqual([69, 74]);
    expect(bodyYDomain(points, ['weight', 'fatMass'])).toEqual([12, 74]);
    expect(bodyYDomain(points, ['muscle'])).toBeNull();
  });
});
