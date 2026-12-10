import { describe, expect, it } from 'vitest';
import {
  copyRoutineName,
  formatAssignedDays,
  formatDayList,
  formatRoutineSummary,
  formatTargetSummary,
  withObjectParticle,
} from './routineFormat';

const targets = (
  targetSets: number,
  targetReps: number | null,
  targetWeight: number | null,
  targetDurationSec: number | null,
) => ({ targetSets, targetReps, targetWeight, targetDurationSec });

describe('목표값 요약 (T5 2.1절)', () => {
  it('기록 유형별 형식', () => {
    expect(formatTargetSummary('WEIGHT_REPS', targets(4, 8, 60, null))).toBe('4세트 × 8회, 60 kg');
    expect(formatTargetSummary('WEIGHT_REPS', targets(4, 8, null, null))).toBe('4세트 × 8회');
    expect(formatTargetSummary('WEIGHT_REPS', targets(3, 5, 0, null))).toBe('3세트 × 5회, 0 kg');
    expect(formatTargetSummary('REPS_ONLY', targets(3, 10, null, null))).toBe('3세트 × 10회');
    expect(formatTargetSummary('DURATION', targets(3, null, null, 60))).toBe('3세트 × 01:00');
  });

  it('루틴 요약', () => {
    expect(formatRoutineSummary(5, 18)).toBe('운동 5개, 18세트');
    expect(formatRoutineSummary(0, 0)).toBe('운동 0개');
  });
});

describe('배정 요일 (T5 2.2절)', () => {
  it('월요일부터 표시 순서대로 잇는다', () => {
    expect(formatAssignedDays([0, 1, 4])).toBe('매주 월, 목, 일');
    expect(formatAssignedDays([6, 2])).toBe('매주 화, 토');
    expect(formatAssignedDays([])).toBe('배정 없음');
  });
});

describe('삭제 확인의 요일 목록', () => {
  it('월요일부터 쉼표로 잇고, 없으면 빈 문자열', () => {
    expect(formatDayList([4, 1])).toBe('월, 목');
    expect(formatDayList([])).toBe('');
  });
});

describe('복제 이름 (T5 7.1절)', () => {
  it('원본 이름 뒤에 ` (사본)`을 붙인다', () => {
    expect(copyRoutineName('상체 A')).toBe('상체 A (사본)');
  });

  it('50자 이름은 원본 쪽을 잘라 50자 안에 맞춘다', () => {
    const name = '가'.repeat(50);
    const copied = copyRoutineName(name);
    expect(copied).toHaveLength(50);
    expect(copied).toBe(`${'가'.repeat(45)} (사본)`);
  });

  it('딱 맞는 길이는 자르지 않고, 자른 끝의 공백은 지운다', () => {
    expect(copyRoutineName('가'.repeat(45))).toBe(`${'가'.repeat(45)} (사본)`);
    expect(copyRoutineName(`${'가'.repeat(44)} 나다`)).toBe(`${'가'.repeat(44)} (사본)`);
  });
});

describe('목적격 조사', () => {
  it('받침 유무로 을/를을 고른다', () => {
    expect(withObjectParticle('벤치프레스')).toBe('벤치프레스를');
    expect(withObjectParticle('풀업')).toBe('풀업을');
    expect(withObjectParticle('Squat')).toBe('Squat를');
  });
});
