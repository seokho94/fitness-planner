import { describe, expect, it } from 'vitest';
import { deleteDescription, EXERCISE_TEXTS, objectParticle } from './exerciseTexts';

describe('운동 문구 (T3 6.3·7.3·7.4.2절)', () => {
  it('받침에 따라 을/를을 고른다', () => {
    expect(objectParticle('케이블 Y 레이즈')).toBe('를');
    expect(objectParticle('풀업')).toBe('을');
    expect(objectParticle('Lat Pulldown')).toBe('를');
    expect(EXERCISE_TEXTS.added('케이블 Y 레이즈')).toBe("'케이블 Y 레이즈'를 추가했어요");
    expect(EXERCISE_TEXTS.deleted('토즈 투 바')).toBe("'토즈 투 바'를 삭제했어요");
  });

  it('루틴·지난 기록이 없으면 "라이브러리에서 사라져요."', () => {
    expect(deleteDescription({ routineNames: [], completedSetCount: 0 })).toBe(
      '라이브러리에서 사라져요.',
    );
  });

  it('AC-EX06-03 지난 기록만 있으면 세트 수를 붙인다', () => {
    expect(deleteDescription({ routineNames: [], completedSetCount: 24 })).toBe(
      '라이브러리에서 사라져요. 지난 기록 24세트는 그대로 남아요.',
    );
  });

  it('AC-EX06-04 루틴 이름은 2개까지 쓰고 넘으면 "외 N개"', () => {
    expect(deleteDescription({ routineNames: ['상체 A'], completedSetCount: 0 })).toBe(
      '라이브러리에서 사라지고 루틴 1개(상체 A)에서도 빠져요.',
    );
    expect(
      deleteDescription({ routineNames: ['상체 A', '어깨 집중'], completedSetCount: 24 }),
    ).toBe(
      '라이브러리에서 사라지고 루틴 2개(상체 A, 어깨 집중)에서도 빠져요. 지난 기록 24세트는 그대로 남아요.',
    );
    expect(
      deleteDescription({ routineNames: ['상체 A', '어깨 집중', '코어'], completedSetCount: 0 }),
    ).toBe('라이브러리에서 사라지고 루틴 3개(상체 A, 어깨 집중 외 1개)에서도 빠져요.');
  });
});
