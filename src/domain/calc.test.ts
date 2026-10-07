import { describe, expect, it } from 'vitest';
import {
  type ExerciseInfo,
  aggregatedSetsOf,
  bodyFatMassKg,
  estimateOneRepMax,
  muscleFrequency,
  sessionOneRepMax,
  sessionSummary,
  setVolume,
} from './calc';
import { formatBodyKg, formatOneRepMax, formatVolume } from './format';
import type { UUID, WorkoutSession, WorkoutSet } from './types';

const T = '2026-09-29T10:00:00.000Z';

function session(overrides: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: 's1',
    createdAt: T,
    updatedAt: T,
    deletedAt: null,
    routineId: null,
    status: 'COMPLETED',
    startedAt: '2026-09-29T10:00:00.000Z',
    endedAt: '2026-09-29T10:52:30.000Z',
    note: '',
    restTimerEndsAt: null,
    ...overrides,
  };
}

let seq = 0;
function set(exerciseId: UUID, overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  seq += 1;
  return {
    id: `set-${seq}`,
    createdAt: T,
    updatedAt: T,
    deletedAt: null,
    sessionId: 's1',
    exerciseId,
    exerciseOrder: 0,
    setOrder: seq,
    setType: 'NORMAL',
    weight: null,
    reps: null,
    durationSec: null,
    rpe: null,
    isCompleted: true,
    completedAt: T,
    ...overrides,
  };
}

const exercises = new Map<UUID, ExerciseInfo>([
  ['bench', { trackingType: 'WEIGHT_REPS', primaryMuscle: 'CHEST' }],
  ['pushdown', { trackingType: 'WEIGHT_REPS', primaryMuscle: 'TRICEPS' }],
  ['pullup', { trackingType: 'REPS_ONLY', primaryMuscle: 'BACK' }],
  ['plank', { trackingType: 'DURATION', primaryMuscle: 'ABS' }],
]);

describe('집계 대상 세트 (T1 5장)', () => {
  it('삭제·미완료·워밍업 세트와 진행 중·삭제된 세션의 세트는 빠진다', () => {
    const ok = set('bench', { weight: 60, reps: 10 });
    const sets = [
      ok,
      set('bench', { weight: 60, reps: 10, deletedAt: T }),
      set('bench', { weight: 60, reps: 10, isCompleted: false }),
      set('bench', { weight: 40, reps: 12, setType: 'WARMUP' }),
      set('bench', { weight: 60, reps: 10, sessionId: 'other' }),
    ];

    expect(aggregatedSetsOf(session(), sets)).toEqual([ok]);
    expect(aggregatedSetsOf(session({ status: 'IN_PROGRESS' }), sets)).toEqual([]);
    expect(aggregatedSetsOf(session({ deletedAt: T }), sets)).toEqual([]);
  });
});

describe('세트 볼륨과 세션 지표 (T1 5.1절)', () => {
  it('T1 예시: 볼륨 1,080 kg, 총 횟수 10회, 세트 수 3', () => {
    const sets = [
      set('bench', { weight: 60, reps: 10 }),
      set('bench', { weight: 60, reps: 8 }),
      set('bench', { weight: 40, reps: 12, setType: 'WARMUP' }),
      set('pullup', { reps: 10 }),
    ];

    const summary = sessionSummary(session(), sets, exercises);

    expect(summary.volumeKg).toBe(1080);
    expect(formatVolume(summary.volumeKg)).toBe('1,080 kg');
    expect(summary.totalReps).toBe(10);
    expect(summary.setCount).toBe(3);
    expect(summary.weightRepsSetCount).toBe(2);
    expect(summary.repsOnlySetCount).toBe(1);
    expect(summary.durationSetCount).toBe(0);
    expect(summary.sessionDurationSec).toBe(52 * 60 + 30);
  });

  it('DURATION 세트는 총 운동 시간에만, 0kg 세트는 세트 수에만 들어간다', () => {
    const sets = [
      set('plank', { durationSec: 60 }),
      set('plank', { durationSec: 45 }),
      set('bench', { weight: 0, reps: 10 }),
    ];

    const summary = sessionSummary(session(), sets, exercises);

    expect(summary.totalDurationSec).toBe(105);
    expect(summary.volumeKg).toBe(0);
    expect(summary.totalReps).toBe(0);
    expect(summary.setCount).toBe(3);
  });

  it('세트 볼륨은 WEIGHT_REPS만 계산하고 반올림하지 않는다', () => {
    expect(setVolume(set('bench', { weight: 61.25, reps: 3 }), 'WEIGHT_REPS')).toBe(183.75);
    expect(setVolume(set('pullup', { reps: 10 }), 'REPS_ONLY')).toBe(0);
  });

  it('종료되지 않은 세션의 세션 시간은 null이다', () => {
    expect(sessionSummary(session({ endedAt: null }), [], exercises).sessionDurationSec).toBeNull();
  });
});

describe('추정 1RM (T1 5.2절)', () => {
  it('1회는 중량 그대로, 2~12회는 Epley 공식이다', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.6667, 4);
    expect(estimateOneRepMax(80, 12)).toBeCloseTo(112, 10);
  });

  it('12회를 넘는 세트와 0kg 세트는 계산에서 빠진다', () => {
    expect(estimateOneRepMax(60, 13)).toBeNull();
    expect(estimateOneRepMax(60, 15)).toBeNull();
    expect(estimateOneRepMax(0, 5)).toBeNull();
    expect(estimateOneRepMax(0, 1)).toBeNull();
    expect(estimateOneRepMax(null, 5)).toBeNull();
  });

  it('T1 예시: 세션 최댓값 116.7 kg', () => {
    const sets = [
      set('bench', { weight: 100, reps: 1 }),
      set('bench', { weight: 100, reps: 5 }),
      set('bench', { weight: 80, reps: 12 }),
      set('bench', { weight: 60, reps: 15 }),
    ];

    const oneRepMax = sessionOneRepMax(session(), sets, 'bench', exercises);

    expect(oneRepMax).toBeCloseTo(116.6667, 4);
    expect(formatOneRepMax(oneRepMax)).toBe('116.7 kg');
  });

  it('제외 세트(12회 초과, 0kg, 워밍업)가 더 커도 최댓값에 들어가지 않는다', () => {
    const sets = [
      set('bench', { weight: 60, reps: 8 }),
      set('bench', { weight: 200, reps: 20 }),
      set('bench', { weight: 0, reps: 10 }),
      set('bench', { weight: 150, reps: 1, setType: 'WARMUP' }),
    ];

    expect(sessionOneRepMax(session(), sets, 'bench', exercises)).toBeCloseTo(76, 10);
  });

  it('대상 세트가 없으면 null이다', () => {
    const sets = [set('bench', { weight: 60, reps: 15 }), set('bench', { weight: 0, reps: 5 })];

    expect(sessionOneRepMax(session(), sets, 'bench', exercises)).toBeNull();
  });
});

describe('부위별 빈도 (T1 5.3절)', () => {
  it('T1 예시: 주 부위만 세트당 1로 세고 DURATION은 횟수가 없다', () => {
    const sets = [
      ...Array.from({ length: 4 }, () => set('bench', { weight: 60, reps: 8 })),
      ...Array.from({ length: 3 }, () => set('pushdown', { weight: 20, reps: 12 })),
      ...Array.from({ length: 2 }, () => set('plank', { durationSec: 60 })),
      set('bench', { weight: 40, reps: 12, setType: 'WARMUP' }),
    ];

    const result = muscleFrequency([session()], sets, exercises);

    expect(result.get('CHEST')).toEqual({ sets: 4, reps: 32 });
    expect(result.get('TRICEPS')).toEqual({ sets: 3, reps: 36 });
    expect(result.get('ABS')).toEqual({ sets: 2, reps: 0 });
    expect(result.has('SHOULDERS')).toBe(false);
  });
});

describe('체지방량 (T1 5.4절)', () => {
  it('T1 예시: 75.0 kg × 18.5% → 13.875, 표시 13.9 kg', () => {
    const mass = bodyFatMassKg({ weightKg: 75, bodyFatPercent: 18.5 });

    expect(mass).toBeCloseTo(13.875, 10);
    expect(formatBodyKg(mass)).toBe('13.9 kg');
  });

  it('체지방률이 없으면 계산하지 않는다', () => {
    expect(bodyFatMassKg({ weightKg: 75, bodyFatPercent: null })).toBeNull();
  });
});
