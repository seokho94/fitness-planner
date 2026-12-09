import { describe, expect, it } from 'vitest';
import {
  completionDraft,
  isCompletableValue,
  normalizeSetValue,
  placeholderValues,
} from './setValues';

const EMPTY = { weight: null, reps: null, durationSec: null };

describe('세트 입력 규칙 (T6 2.1절, 4.3절)', () => {
  it('횟수·시간의 0은 빈 칸, 중량 0은 그대로 둔다', () => {
    expect(normalizeSetValue('reps', 0)).toBeNull();
    expect(normalizeSetValue('durationSec', 0)).toBeNull();
    expect(normalizeSetValue('weight', 0)).toBe(0);
  });

  it('완료할 수 있는 값은 T1 4.4절 범위 안이고 횟수·시간은 정수다', () => {
    expect(isCompletableValue('weight', 0)).toBe(true);
    expect(isCompletableValue('weight', 1000.5)).toBe(false);
    expect(isCompletableValue('reps', 0)).toBe(false);
    expect(isCompletableValue('reps', 8.5)).toBe(false);
    expect(isCompletableValue('durationSec', 86400)).toBe(true);
    expect(isCompletableValue('durationSec', null)).toBe(false);
  });

  it('placeholder는 기록 유형의 칸만, 범위 안 값만 쓴다 (T6 4.5.4절)', () => {
    expect(placeholderValues({ weight: 60, reps: 8, durationSec: null }, 'WEIGHT_REPS')).toEqual({
      weight: 60,
      reps: 8,
    });
    expect(placeholderValues({ weight: 60, reps: 2000, durationSec: null }, 'WEIGHT_REPS')).toEqual(
      { weight: 60 },
    );
    expect(placeholderValues(undefined, 'REPS_ONLY')).toEqual({});
  });

  it('완료할 때 빈 필수 칸은 placeholder로 채우고, 채울 수 없는 칸을 돌려준다', () => {
    expect(completionDraft({ ...EMPTY, reps: 10 }, { weight: 60 }, 'WEIGHT_REPS')).toEqual({
      values: { weight: 60, reps: 10 },
      missing: [],
    });
    expect(completionDraft({ ...EMPTY, reps: 0 }, {}, 'WEIGHT_REPS')).toEqual({
      values: {},
      missing: ['weight', 'reps'],
    });
    expect(completionDraft({ ...EMPTY, durationSec: 90 }, {}, 'DURATION')).toEqual({
      values: { durationSec: 90 },
      missing: [],
    });
  });
});
