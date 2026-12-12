import { describe, expect, it } from 'vitest';
import {
  formatBucketPeriod,
  formatCompact,
  formatDuration,
  formatKg,
  formatMonthDayWeekday,
  formatMuscleSets,
  formatRange,
  formatTickMonth,
  formatTickMonthDay,
} from './format';
import { METRICS, oneRmDomain, timeDomain } from './metrics';

describe('축 형식 (T7 7.3절)', () => {
  it('주 버킷 눈금은 M/d, 월 버킷은 M월이고 1월만 yy년 1월', () => {
    expect(formatTickMonthDay('2026-09-28')).toBe('9/28');
    expect(formatTickMonth('2026-09-01')).toBe('9월');
    expect(formatTickMonth('2026-01-01')).toBe('26년 1월');
  });

  it('볼륨 눈금은 한국어 축약 표기', () => {
    expect(formatCompact(3790)).toBe('3.8천');
    expect(formatCompact(12000)).toBe('1.2만');
  });

  it('시간은 mm:ss, 60분 이상이면 h:mm:ss', () => {
    expect(formatDuration(60)).toBe('01:00');
    expect(formatDuration(3725)).toBe('1:02:05');
  });

  it('1RM Y축은 5 단위로 여유를 두고 0 아래로 내려가지 않는다', () => {
    expect(oneRmDomain([100, 116.7])).toEqual([95, 125]);
    expect(oneRmDomain([3])).toEqual([0, 10]);
  });

  it('점 1개면 X축을 앞뒤 3일로 넓힌다', () => {
    const t = new Date(2026, 8, 30, 7, 30).getTime();
    const day = 24 * 60 * 60 * 1000;
    expect(timeDomain([t])).toEqual([t - 3 * day, t + 3 * day]);
    expect(timeDomain([t, t + day])).toEqual([t, t + day]);
  });
});

describe('툴팁 내용 (T7 7.4절)', () => {
  it('버킷 기간 표기', () => {
    expect(formatBucketPeriod('2026-09-28', '2026-10-04', 'week')).toBe('9월 28일 ~ 10월 4일');
    expect(formatBucketPeriod('2026-09-01', '2026-09-30', 'month')).toBe('2026년 9월');
  });

  it('세션 날짜는 요일을 붙인다', () => {
    expect(formatMonthDayWeekday(new Date(2026, 8, 30, 7, 30).getTime())).toBe('9월 30일 (수)');
  });

  it('지표 값 표기', () => {
    expect(`${METRICS.volume.tooltipLabel} ${formatKg(3790)}`).toBe('볼륨 3,790 kg');
    expect(`${METRICS.oneRm.tooltipLabel} ${METRICS.oneRm.formatValue(116.66)}`).toBe(
      '추정 1RM 116.7 kg',
    );
    expect(`${METRICS.maxReps.tooltipLabel} ${METRICS.maxReps.formatValue(10)}`).toBe('최고 10회');
    expect(`${METRICS.maxDuration.tooltipLabel} ${METRICS.maxDuration.formatValue(60)}`).toBe(
      '최장 01:00',
    );
  });

  it('부위별 세트 수', () => {
    expect(formatMuscleSets({ sets: 3, reps: 33 })).toBe('3세트 · 33회');
    expect(formatMuscleSets({ sets: 2, reps: null })).toBe('2세트');
  });

  it('해가 바뀌는 기간은 연도를 붙인다', () => {
    expect(formatRange('2025-11-01', '2026-10-31')).toBe(
      '2025년 11월 1일부터 2026년 10월 31일까지',
    );
  });
});
