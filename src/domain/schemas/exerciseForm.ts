// 운동 추가·편집 폼 검증 (T3 6.4절, 7.5절). 이름 중복은 DB 조회가 필요하므로 화면과 Repository가 따로 검사한다.
import { z } from 'zod';
import { MAX_SECONDARY_MUSCLES, TEXT_LIMITS } from '../constants';
import type { Equipment, MuscleGroup } from '../enums';
import { exerciseNameLength, sanitizeExerciseName } from '../exerciseName';
import type { Exercise } from '../types';
import { EquipmentSchema, MuscleGroupSchema, TrackingTypeSchema } from './common';

/** 오류 문구 (T3 6.4절) */
export const EXERCISE_FORM_MESSAGES = {
  nameRequired: '운동 이름을 입력해 주세요',
  nameTooLong: `${TEXT_LIMITS.exerciseName.max}자 이내로 입력해 주세요`,
  duplicateName: (existing: string) => `이미 있는 운동이에요: ${existing}`,
  primaryRequired: '주 부위를 하나 선택해 주세요',
  secondaryInvalid: '보조 부위를 다시 선택해 주세요',
  equipmentRequired: '장비를 선택해 주세요',
} as const;

const M = EXERCISE_FORM_MESSAGES;

/** 저장할 입력 필드 */
export type ExerciseFormOutput = Pick<
  Exercise,
  'name' | 'primaryMuscle' | 'secondaryMuscles' | 'equipment' | 'trackingType'
>;

/** 폼 값. 주 부위·장비는 처음에 고르지 않은 상태(`''`)다(T3 6.2.1절 #2, #4). */
export type ExerciseFormValues = Omit<ExerciseFormOutput, 'primaryMuscle' | 'equipment'> & {
  primaryMuscle: MuscleGroup | '';
  equipment: Equipment | '';
};

/** 이름 칸 검사. 가공(T3 2.2절) 후 길이를 코드 포인트로 잰다. 통과하면 `undefined` */
export function exerciseNameError(raw: string): string | undefined {
  const name = sanitizeExerciseName(raw);
  if (name === '') return M.nameRequired;
  if (exerciseNameLength(name) > TEXT_LIMITS.exerciseName.max) return M.nameTooLong;
  return undefined;
}

/** 운동 폼 스키마. 통과하면 이름을 가공한 저장 입력을 돌려준다. */
export const ExerciseFormSchema = z
  .object({
    name: z.string(),
    primaryMuscle: z.union([MuscleGroupSchema, z.literal('')]),
    secondaryMuscles: z.array(MuscleGroupSchema),
    equipment: z.union([EquipmentSchema, z.literal('')]),
    trackingType: TrackingTypeSchema,
  })
  .superRefine((values, ctx) => {
    const add = (path: keyof ExerciseFormValues, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    const nameError = exerciseNameError(values.name);
    if (nameError) add('name', nameError);
    if (values.primaryMuscle === '') add('primaryMuscle', M.primaryRequired);
    const { secondaryMuscles } = values;
    if (
      secondaryMuscles.length > MAX_SECONDARY_MUSCLES ||
      new Set(secondaryMuscles).size !== secondaryMuscles.length ||
      (values.primaryMuscle !== '' && secondaryMuscles.includes(values.primaryMuscle))
    ) {
      add('secondaryMuscles', M.secondaryInvalid);
    }
    if (values.equipment === '') add('equipment', M.equipmentRequired);
  })
  .transform(
    (values): ExerciseFormOutput => ({
      name: sanitizeExerciseName(values.name),
      // superRefine을 통과했으므로 빈 값이 아니다
      primaryMuscle: values.primaryMuscle as MuscleGroup,
      secondaryMuscles: [...values.secondaryMuscles],
      equipment: values.equipment as Equipment,
      trackingType: values.trackingType,
    }),
  );
