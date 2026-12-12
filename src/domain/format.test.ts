import { describe, expect, it } from 'vitest';
import {
  EMPTY_VALUE,
  formatBodyFatPercent,
  formatBodyKg,
  formatDate,
  formatDateRange,
  formatDelta,
  formatDuration,
  formatMonthDay,
  formatMonthTitle,
  formatOneRepMax,
  formatRecentDate,
  formatReps,
  formatRpe,
  formatSetCount,
  formatSetSummary,
  formatShortDate,
  formatTime,
  formatTimer,
  formatVolume,
  formatWeight,
} from './format';

const NOW = new Date(2026, 9, 7, 12, 0); // 2026-10-07(수)

describe('숫자 표시 (IA 5.1절)', () => {
  it('중량은 소수점 최대 2자리이고 끝의 0을 지운다', () => {
    expect(formatWeight(61.25)).toBe('61.25 kg');
    expect(formatWeight(62.5)).toBe('62.5 kg');
    expect(formatWeight(60)).toBe('60 kg');
    expect(formatSetSummary(60, 8)).toBe('60 kg × 8회');
  });

  it('볼륨은 정수 반올림과 천 단위 쉼표', () => {
    expect(formatVolume(1080)).toBe('1,080 kg');
    expect(formatVolume(12339.6)).toBe('12,340 kg');
  });

  it('1RM은 소수점 1자리, 체중류는 1자리 고정', () => {
    expect(formatOneRepMax(100)).toBe('100.0 kg');
    expect(formatOneRepMax(84.46)).toBe('84.5 kg');
    expect(formatBodyKg(72)).toBe('72.0 kg');
    expect(formatBodyFatPercent(18.5)).toBe('18.5%');
  });

  it('RPE·횟수·세트 수', () => {
    expect(formatRpe(8.5)).toBe('RPE 8.5');
    expect(formatRpe(8)).toBe('RPE 8');
    expect(formatReps(1024)).toBe('1,024회');
    expect(formatSetCount(18)).toBe('18세트');
  });

  it('증감은 부호를 붙이고 원래 지표의 자릿수를 따른다', () => {
    expect(formatDelta(1.2, 'body')).toBe('+1.2 kg');
    expect(formatDelta(-0.4, 'body')).toBe('-0.4 kg');
    expect(formatDelta(0, 'body')).toBe('0.0 kg');
    expect(formatDelta(-0.04, 'body')).toBe('0.0 kg');
    expect(formatDelta(1340.4, 'volume')).toBe('+1,340 kg');
    expect(formatDelta(2.5, 'weight')).toBe('+2.5 kg');
  });

  it('값이 없으면 엔 대시', () => {
    expect(formatWeight(null)).toBe(EMPTY_VALUE);
    expect(formatVolume(undefined)).toBe(EMPTY_VALUE);
    expect(formatDelta(null, 'volume')).toBe(EMPTY_VALUE);
    expect(EMPTY_VALUE).toBe('–');
  });
});

describe('날짜 형식 (IA 5.2절)', () => {
  it("2026-09-29는 '9월 29일 (화)'로 표시된다", () => {
    expect(formatDate('2026-09-29', NOW)).toBe('9월 29일 (화)');
  });

  it('다른 해는 연도를 붙인다', () => {
    expect(formatDate('2025-12-30', NOW)).toBe('2025년 12월 30일 (화)');
  });

  it('요일 없는 날짜는 올해면 연도를 빼고 다른 해면 붙인다 (T5 6.3.1절 최근 체중)', () => {
    expect(formatMonthDay('2026-10-01', NOW)).toBe('10월 1일');
    expect(formatMonthDay('2025-12-30', NOW)).toBe('2025년 12월 30일');
  });

  it('최근 날짜는 오늘·어제를 상대 표기한다', () => {
    expect(formatRecentDate('2026-10-07', NOW)).toBe('오늘');
    expect(formatRecentDate('2026-10-06', NOW)).toBe('어제');
    expect(formatRecentDate('2026-09-29', NOW)).toBe('9월 29일 (화)');
  });

  it('짧은 날짜·월 제목·기간·시각', () => {
    expect(formatShortDate('2026-10-01')).toBe('10/1');
    expect(formatMonthTitle('2026-10-01')).toBe('2026년 10월');
    expect(formatDateRange('2026-09-28', '2026-10-04', NOW)).toBe('9월 28일 ~ 10월 4일');
    expect(formatDateRange('2025-12-29', '2026-01-04', NOW)).toBe(
      '2025년 12월 29일 ~ 2026년 1월 4일',
    );
    expect(formatTime(new Date(2026, 9, 1, 19, 30))).toBe('19:30');
  });
});

describe('지속 시간 (IA 5.3절)', () => {
  it('타이머는 mm:ss, 60분 이상은 h:mm:ss', () => {
    expect(formatTimer(90)).toBe('01:30');
    expect(formatTimer(45)).toBe('00:45');
    expect(formatTimer(3600 + 5 * 60 + 12)).toBe('1:05:12');
    expect(formatTimer(59 * 60 + 59.9)).toBe('59:59');
  });

  it("총 시간은 분 단위로 내림한다: 52분 30초 → '52분'", () => {
    expect(formatDuration(52 * 60 + 30)).toBe('52분');
    expect(formatDuration(48 * 60)).toBe('48분');
    expect(formatDuration(3600 + 5 * 60 + 59)).toBe('1시간 5분');
    expect(formatDuration(59)).toBe('1분 미만');
  });
});
