import { describe, expect, it } from 'vitest';
import type { Exercise } from '../types';
import {
  newRoutineFormItem,
  ROUTINE_FORM_MESSAGES,
  routineFormSchema,
  toRoutineExerciseInput,
  type RoutineFormValues,
} from './routineForm';

const T0 = '2026-10-01T09:00:00.000Z';

function exercise(trackingType: Exercise['trackingType'], id = 'e-1'): Exercise {
  return {
    id,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
    name: '운동',
    primaryMuscle: 'CHEST',
    secondaryMuscles: [],
    equipment: 'BARBELL',
    trackingType,
    isCustom: false,
  };
}

const messages = (values: RoutineFormValues) => {
  const result = routineFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}:${i.message}`);
};

describe('루틴 폼 스키마 (T5 4.6절)', () => {
  it('새 항목은 기록 유형별 기본값을 쓴다 (T5 4.2절)', () => {
    expect(newRoutineFormItem(exercise('WEIGHT_REPS'))).toMatchObject({
      targetSets: 3,
      targetReps: 10,
      targetWeight: null,
      targetDurationSec: null,
    });
    expect(newRoutineFormItem(exercise('REPS_ONLY'))).toMatchObject({
      targetReps: 10,
      targetWeight: null,
    });
    expect(newRoutineFormItem(exercise('DURATION'))).toMatchObject({
      targetReps: null,
      targetDurationSec: 60,
    });
  });

  it('이름은 앞뒤 공백을 빼고 1자 이상, 운동은 1개 이상', () => {
    expect(messages({ name: '   ', note: '', items: [] })).toEqual([
      `name:${ROUTINE_FORM_MESSAGES.nameRequired}`,
      `items:${ROUTINE_FORM_MESSAGES.itemsRequired}`,
    ]);
    expect(
      messages({ name: ' 상체 A ', note: '', items: [newRoutineFormItem(exercise('REPS_ONLY'))] }),
    ).toEqual([]);
  });

  it('시간은 5초~60분, 기록 유형의 필수 값이 비면 오류', () => {
    const duration = { ...newRoutineFormItem(exercise('DURATION')), targetDurationSec: 3 };
    const reps = { ...newRoutineFormItem(exercise('REPS_ONLY', 'e-2')), targetReps: null };
    expect(messages({ name: 'A', note: '', items: [duration, reps] })).toEqual([
      `items.0.targetDurationSec:${ROUTINE_FORM_MESSAGES.duration}`,
      `items.1.targetReps:${ROUTINE_FORM_MESSAGES.reps}`,
    ]);
  });

  it('저장 입력은 기록 유형에 쓰지 않는 필드를 null로 맞춘다', () => {
    const item = {
      ...newRoutineFormItem(exercise('DURATION')),
      itemId: 'r-1',
      targetReps: 10,
      targetWeight: 60,
    };
    expect(toRoutineExerciseInput(item)).toEqual({
      id: 'r-1',
      exerciseId: 'e-1',
      targetSets: 3,
      targetReps: null,
      targetWeight: null,
      targetDurationSec: 60,
    });
    expect(toRoutineExerciseInput(newRoutineFormItem(exercise('WEIGHT_REPS')))).not.toHaveProperty(
      'id',
    );
  });
});
