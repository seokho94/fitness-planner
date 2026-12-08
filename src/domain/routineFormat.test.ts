import { describe, expect, it } from 'vitest';
import {
  formatAssignedDays,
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

describe('목적격 조사', () => {
  it('받침 유무로 을/를을 고른다', () => {
    expect(withObjectParticle('벤치프레스')).toBe('벤치프레스를');
    expect(withObjectParticle('풀업')).toBe('풀업을');
    expect(withObjectParticle('Squat')).toBe('Squat를');
  });
});
