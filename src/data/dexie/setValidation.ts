// 세트 값 검사 (T1 4.1·4.4·8.1절). SetRepository와 SessionRepository.updateCompleted가 함께 쓴다.
import { RANGES } from '../../domain/constants';
import { SetValidationError } from '../../domain/errors';
import {
  checkSetTrackingFields,
  WorkoutSetBaseSchema,
  type FieldIssue,
} from '../../domain/schemas';
import type { WorkoutSet } from '../../domain/types';
import type { SetValuesPatch } from '../repositories/setRepository';
import type { FitnessDb } from './db';

type ValueField = keyof SetValuesPatch;

export const SET_VALUE_FIELDS = [
  'weight',
  'reps',
  'durationSec',
  'rpe',
] as const satisfies readonly ValueField[];

const SetValuesSchema = WorkoutSetBaseSchema.pick({
  weight: true,
  reps: true,
  durationSec: true,
  rpe: true,
});

/** 범위 위반 문구. 저장 범위는 RANGES를 따른다(T1 4.4절). */
const RANGE_MESSAGES: Record<ValueField, string> = {
  weight: `중량은 ${RANGES.weight.min}~${RANGES.weight.max} kg 사이로 입력해 주세요`,
  reps: `횟수는 ${RANGES.reps.min}~${RANGES.reps.max}회 사이로 입력해 주세요`,
  durationSec: `시간은 ${RANGES.durationSec.min}~${RANGES.durationSec.max}초 사이로 입력해 주세요`,
  rpe: `RPE는 ${RANGES.rpe.min}~${RANGES.rpe.max} 사이 0.5 단위로 입력해 주세요`,
};

/** 범위(Zod)와 기록 유형별 필수·null 규칙을 검사한다. 위반하면 `SetValidationError` */
export async function validateSet(db: FitnessDb, set: WorkoutSet): Promise<void> {
  const issues: FieldIssue[] = [];
  const parsed = SetValuesSchema.safeParse(set);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0]) as ValueField;
      issues.push({ path: key, message: RANGE_MESSAGES[key] ?? issue.message });
    }
  }
  const exercise = await db.exercises.get(set.exerciseId);
  if (!exercise) {
    issues.push({ path: 'exerciseId', message: '운동 정보를 찾을 수 없어요' });
  } else {
    issues.push(...checkSetTrackingFields(set, exercise.trackingType));
  }
  if (issues.length > 0) throw new SetValidationError(issues[0]!.message, issues);
}

/** 넘긴 필드만 남기고 `reps`·`durationSec`의 0을 `null`로 바꾼다(T1 2.6절 빈 입력값 정책). */
export function normalizeSetValues(patch: SetValuesPatch): SetValuesPatch {
  const result: SetValuesPatch = {};
  for (const key of SET_VALUE_FIELDS) {
    const value = patch[key];
    if (value === undefined) continue;
    result[key] = (key === 'reps' || key === 'durationSec') && value === 0 ? null : value;
  }
  return result;
}
