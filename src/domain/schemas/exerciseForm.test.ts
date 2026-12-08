import { describe, expect, it } from 'vitest';
import {
  EXERCISE_FORM_MESSAGES as M,
  ExerciseFormSchema,
  exerciseNameError,
  type ExerciseFormValues,
} from './exerciseForm';

const valid: ExerciseFormValues = {
  name: '케이블 Y 레이즈',
  primaryMuscle: 'SHOULDERS',
  secondaryMuscles: ['BACK'],
  equipment: 'CABLE',
  trackingType: 'WEIGHT_REPS',
};

function messages(values: Partial<ExerciseFormValues>): Record<string, string> {
  const result = ExerciseFormSchema.safeParse({ ...valid, ...values });
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
}

describe('운동 폼 스키마 (T3 6.4절)', () => {
  it('정상 값은 통과하고 이름을 가공한다', () => {
    const result = ExerciseFormSchema.safeParse({ ...valid, name: '  원암   케이블  로우 ' });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ ...valid, name: '원암 케이블 로우' });
  });

  it('공백만 있는 이름은 필수 오류, 51자는 길이 오류, 50자는 통과', () => {
    expect(messages({ name: '   ' })).toEqual({ name: M.nameRequired });
    expect(messages({ name: '가'.repeat(51) })).toEqual({ name: M.nameTooLong });
    expect(messages({ name: '가'.repeat(50) })).toEqual({});
  });

  it('이름 길이는 코드 포인트로 센다', () => {
    expect(exerciseNameError('💪'.repeat(50))).toBeUndefined();
    expect(exerciseNameError('💪'.repeat(51))).toBe(M.nameTooLong);
  });

  it('주 부위·장비를 고르지 않으면 각 필드 오류', () => {
    expect(messages({ primaryMuscle: '', equipment: '' })).toEqual({
      primaryMuscle: M.primaryRequired,
      equipment: M.equipmentRequired,
    });
  });

  it('보조 부위는 5개까지, 중복·주 부위 포함 불가', () => {
    const six: ExerciseFormValues['secondaryMuscles'] = [
      'CHEST',
      'BACK',
      'BICEPS',
      'TRICEPS',
      'FOREARMS',
      'ABS',
    ];
    expect(messages({ secondaryMuscles: six })).toEqual({ secondaryMuscles: M.secondaryInvalid });
    expect(messages({ secondaryMuscles: six.slice(0, 5) })).toEqual({});
    expect(messages({ secondaryMuscles: ['BACK', 'BACK'] })).toEqual({
      secondaryMuscles: M.secondaryInvalid,
    });
    expect(messages({ secondaryMuscles: ['SHOULDERS'] })).toEqual({
      secondaryMuscles: M.secondaryInvalid,
    });
  });
});
