// 루틴 편집 폼(S-06) 스키마와 변환 (T5 4.2·4.5·4.6절)
import { z } from 'zod';
import { DEFAULT_ROUTINE_EXERCISE_TARGETS, RANGES, TEXT_LIMITS } from '../constants';
import { EQUIPMENTS, TRACKING_TYPES } from '../enums';
import type { Exercise, Routine, RoutineExercise } from '../types';

/** 스테퍼 범위. 시간은 저장 범위(1초~)보다 좁힌 5초~60분이다(T5 4.2절). */
export const ROUTINE_TARGET_LIMITS = {
  targetSets: RANGES.targetSets,
  targetReps: RANGES.targetReps,
  targetWeight: RANGES.targetWeight,
  targetDurationSec: { min: 5, max: RANGES.targetDurationSec.max },
} as const;

/** 인라인 오류 문구 (T5 4.6절) */
export const ROUTINE_FORM_MESSAGES = {
  nameRequired: '루틴 이름을 입력해 주세요',
  nameTooLong: `${TEXT_LIMITS.routineName.max}자 이내로 입력해 주세요`,
  noteTooLong: `메모는 ${TEXT_LIMITS.routineNote.max}자 이내로 입력해 주세요`,
  itemsRequired: '운동을 하나 이상 추가해 주세요',
  sets: '1~20 사이로 입력해 주세요',
  reps: '1~100회 사이로 입력해 주세요',
  weight: '0~1000 kg 사이로 입력해 주세요',
  duration: '0:05~60:00 사이로 입력해 주세요',
} as const;

const M = ROUTINE_FORM_MESSAGES;
const L = ROUTINE_TARGET_LIMITS;

/** 폼의 운동 항목. 운동 이름·장비·기록 유형은 화면 표시용으로 함께 든다. */
const RoutineFormItemSchema = z
  .object({
    /** 기존 RoutineExercise id. 새 항목은 null */
    itemId: z.string().nullable(),
    exerciseId: z.string(),
    name: z.string(),
    equipment: z.enum(EQUIPMENTS),
    trackingType: z.enum(TRACKING_TYPES),
    targetSets: z.number().int(M.sets).min(L.targetSets.min, M.sets).max(L.targetSets.max, M.sets),
    targetReps: z
      .number()
      .int(M.reps)
      .min(L.targetReps.min, M.reps)
      .max(L.targetReps.max, M.reps)
      .nullable(),
    targetWeight: z
      .number()
      .min(L.targetWeight.min, M.weight)
      .max(L.targetWeight.max, M.weight)
      .nullable(),
    targetDurationSec: z
      .number()
      .int(M.duration)
      .min(L.targetDurationSec.min, M.duration)
      .max(L.targetDurationSec.max, M.duration)
      .nullable(),
  })
  .superRefine((item, ctx) => {
    // 입력칸이 있는 필수 값만 본다. 쓰지 않는 필드는 저장할 때 null로 맞춘다(toRoutineExerciseInput).
    if (item.trackingType !== 'DURATION' && item.targetReps === null) {
      ctx.addIssue({ code: 'custom', path: ['targetReps'], message: M.reps });
    }
    if (item.trackingType === 'DURATION' && item.targetDurationSec === null) {
      ctx.addIssue({ code: 'custom', path: ['targetDurationSec'], message: M.duration });
    }
  });

export const routineFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(TEXT_LIMITS.routineName.min, M.nameRequired)
    .max(TEXT_LIMITS.routineName.max, M.nameTooLong),
  note: z.string().max(TEXT_LIMITS.routineNote.max, M.noteTooLong),
  items: z.array(RoutineFormItemSchema).min(1, M.itemsRequired),
});

export type RoutineFormValues = z.input<typeof routineFormSchema>;
export type RoutineFormItem = RoutineFormValues['items'][number];

export const EMPTY_ROUTINE_FORM: RoutineFormValues = { name: '', note: '', items: [] };

/** 운동을 새로 추가할 때의 항목. 목표값은 기록 유형별 기본값(T5 4.2절) */
export function newRoutineFormItem(exercise: Exercise): RoutineFormItem {
  const { targetSets, targetReps, targetDurationSec } = DEFAULT_ROUTINE_EXERCISE_TARGETS;
  const isDuration = exercise.trackingType === 'DURATION';
  return {
    itemId: null,
    exerciseId: exercise.id,
    name: exercise.name,
    equipment: exercise.equipment,
    trackingType: exercise.trackingType,
    targetSets,
    targetReps: isDuration ? null : targetReps,
    targetWeight: null,
    targetDurationSec: isDuration ? targetDurationSec : null,
  };
}

/** 저장된 루틴을 폼 값으로. 운동 정보를 찾지 못한 항목은 뺀다. */
export function toRoutineFormValues(
  routine: Routine,
  items: readonly RoutineExercise[],
  exercises: ReadonlyMap<string, Exercise>,
): RoutineFormValues {
  return {
    name: routine.name,
    note: routine.note,
    items: items.flatMap((item) => {
      const exercise = exercises.get(item.exerciseId);
      if (!exercise) return [];
      return [
        {
          itemId: item.id,
          exerciseId: item.exerciseId,
          name: exercise.name,
          equipment: exercise.equipment,
          trackingType: exercise.trackingType,
          targetSets: item.targetSets,
          targetReps: item.targetReps,
          targetWeight: item.targetWeight,
          targetDurationSec: item.targetDurationSec,
        },
      ];
    }),
  };
}

/** 저장 입력. 기록 유형에 쓰지 않는 목표 필드는 null로 맞춘다(T5 4.2절 표). */
export function toRoutineExerciseInput(item: RoutineFormItem) {
  const { trackingType } = item;
  return {
    ...(item.itemId !== null && { id: item.itemId }),
    exerciseId: item.exerciseId,
    targetSets: item.targetSets,
    targetReps: trackingType === 'DURATION' ? null : item.targetReps,
    targetWeight: trackingType === 'WEIGHT_REPS' ? item.targetWeight : null,
    targetDurationSec: trackingType === 'DURATION' ? item.targetDurationSec : null,
  };
}

/** 폼 항목들의 목표 세트 합 */
export function totalTargetSets(items: readonly Pick<RoutineFormItem, 'targetSets'>[]): number {
  return items.reduce((sum, item) => sum + item.targetSets, 0);
}
