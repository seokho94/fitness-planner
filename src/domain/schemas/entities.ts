// 엔티티 Zod 스키마 (T1 2장 범위). 폼과 가져오기(T9 3.3절)에서 같이 쓴다.
// - 기록 유형별 필수·null 규칙은 운동의 trackingType이 필요하므로 tracking.ts에 둔다.
// - "현재 시각 이하"(startedAt), "오늘 이하"(measuredOn) 규칙은 기기 시계에 따라 달라지므로
//   여기서 검사하지 않는다(T9 3.3절). 폼에서 따로 검사한다.
// - Zod v4는 refine한 object를 extend할 수 없으므로 *BaseSchema(refine 전)도 내보낸다.
import { z } from 'zod';
import {
  MAX_SECONDARY_MUSCLES,
  MIN_MEASURED_ON,
  RANGES,
  RPE_STEP,
  TEXT_LIMITS,
} from '../constants';
import {
  EquipmentSchema,
  IsoDateTimeSchema,
  LocalDateSchema,
  MuscleGroupSchema,
  SessionStatusSchema,
  SetTypeSchema,
  TrackingTypeSchema,
  UuidSchema,
  WeightUnitSchema,
  baseEntityShape,
  checkBaseEntity,
  decimalInRange,
  intInRange,
  trimmedText,
} from './common';

const orderSchema = z.number().int().min(0);

// 2.1 Exercise
export const ExerciseBaseSchema = z.object({
  ...baseEntityShape,
  name: trimmedText(TEXT_LIMITS.exerciseName),
  primaryMuscle: MuscleGroupSchema,
  secondaryMuscles: z.array(MuscleGroupSchema).max(MAX_SECONDARY_MUSCLES),
  equipment: EquipmentSchema,
  trackingType: TrackingTypeSchema,
  isCustom: z.boolean(),
});

export const ExerciseSchema = ExerciseBaseSchema.superRefine((e, ctx) => {
  checkBaseEntity(e, ctx);
  if (new Set(e.secondaryMuscles).size !== e.secondaryMuscles.length) {
    ctx.addIssue({ code: 'custom', path: ['secondaryMuscles'], message: '보조 부위가 중복돼요' });
  }
  if (e.secondaryMuscles.includes(e.primaryMuscle)) {
    ctx.addIssue({
      code: 'custom',
      path: ['secondaryMuscles'],
      message: '주 부위는 보조 부위에 넣을 수 없어요',
    });
  }
});

// 2.2 Routine
export const RoutineBaseSchema = z.object({
  ...baseEntityShape,
  name: trimmedText(TEXT_LIMITS.routineName),
  note: trimmedText(TEXT_LIMITS.routineNote),
});

export const RoutineSchema = RoutineBaseSchema.superRefine(checkBaseEntity);

// 2.3 RoutineExercise
export const RoutineExerciseBaseSchema = z.object({
  ...baseEntityShape,
  routineId: UuidSchema,
  exerciseId: UuidSchema,
  orderIndex: orderSchema,
  targetSets: intInRange(RANGES.targetSets),
  targetReps: intInRange(RANGES.targetReps).nullable(),
  targetWeight: decimalInRange(RANGES.targetWeight, 2).nullable(),
  targetDurationSec: intInRange(RANGES.targetDurationSec).nullable(),
  restSec: intInRange(RANGES.restSec).nullable(),
});

export const RoutineExerciseSchema = RoutineExerciseBaseSchema.superRefine(checkBaseEntity);

// 2.4 WeeklyPlan
export const WeeklyPlanBaseSchema = z.object({
  ...baseEntityShape,
  dayOfWeek: z.literal([0, 1, 2, 3, 4, 5, 6]),
  routineId: UuidSchema,
});

export const WeeklyPlanSchema = WeeklyPlanBaseSchema.superRefine(checkBaseEntity);

// 2.5 WorkoutSession
export const WorkoutSessionBaseSchema = z.object({
  ...baseEntityShape,
  routineId: UuidSchema.nullable(),
  status: SessionStatusSchema,
  startedAt: IsoDateTimeSchema,
  endedAt: IsoDateTimeSchema.nullable(),
  note: trimmedText(TEXT_LIMITS.sessionNote),
  restTimerEndsAt: IsoDateTimeSchema.nullable(),
});

export const WorkoutSessionSchema = WorkoutSessionBaseSchema.superRefine((s, ctx) => {
  checkBaseEntity(s, ctx);
  if (s.status === 'COMPLETED') {
    if (s.endedAt === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: '종료한 세션에는 종료 시각이 필요해요',
      });
    } else if (s.endedAt < s.startedAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: '종료 시각이 시작 시각보다 빨라요',
      });
    }
    if (s.restTimerEndsAt !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['restTimerEndsAt'],
        message: '종료한 세션에는 휴식 타이머가 없어야 해요',
      });
    }
  } else if (s.endedAt !== null) {
    ctx.addIssue({
      code: 'custom',
      path: ['endedAt'],
      message: '진행 중 세션에는 종료 시각이 없어야 해요',
    });
  }
});

// 2.6 WorkoutSet
// 미완료 세트도 reps·durationSec의 0은 거부한다(0 → null 정규화는 Repository 몫, T1 8.1절).
export const WorkoutSetBaseSchema = z.object({
  ...baseEntityShape,
  sessionId: UuidSchema,
  exerciseId: UuidSchema,
  exerciseOrder: orderSchema,
  setOrder: orderSchema,
  setType: SetTypeSchema,
  weight: decimalInRange(RANGES.weight, 2).nullable(),
  reps: intInRange(RANGES.reps).nullable(),
  durationSec: intInRange(RANGES.durationSec).nullable(),
  rpe: z
    .number()
    .min(RANGES.rpe.min)
    .max(RANGES.rpe.max)
    .refine((v) => Number.isInteger(v / RPE_STEP), `RPE는 ${RPE_STEP} 단위로 입력해요`)
    .nullable(),
  isCompleted: z.boolean(),
  completedAt: IsoDateTimeSchema.nullable(),
});

export const WorkoutSetSchema = WorkoutSetBaseSchema.superRefine((s, ctx) => {
  checkBaseEntity(s, ctx);
  if (s.isCompleted && s.completedAt === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['completedAt'],
      message: '완료한 세트에는 완료 시각이 필요해요',
    });
  }
  if (!s.isCompleted && s.completedAt !== null) {
    ctx.addIssue({
      code: 'custom',
      path: ['completedAt'],
      message: '미완료 세트에는 완료 시각이 없어야 해요',
    });
  }
});

// 2.7 BodyMeasurement
export const BodyMeasurementBaseSchema = z.object({
  ...baseEntityShape,
  measuredOn: LocalDateSchema,
  weightKg: decimalInRange(RANGES.weightKg, 2),
  bodyFatPercent: decimalInRange(RANGES.bodyFatPercent, 1).nullable(),
  skeletalMuscleKg: decimalInRange(RANGES.skeletalMuscleKg, 2).nullable(),
  note: trimmedText(TEXT_LIMITS.measurementNote),
});

// refine 순서와 문구는 T9 3.3절, T8 2.3절 V-3·V-9·V-10을 따른다.
export const BodyMeasurementSchema = BodyMeasurementBaseSchema.superRefine((m, ctx) => {
  checkBaseEntity(m, ctx);
  if (m.measuredOn < MIN_MEASURED_ON) {
    ctx.addIssue({
      code: 'custom',
      path: ['measuredOn'],
      message: '측정일은 2000년 1월 1일 이후여야 해요',
    });
  }
  if (m.skeletalMuscleKg !== null && m.skeletalMuscleKg > m.weightKg) {
    ctx.addIssue({
      code: 'custom',
      path: ['skeletalMuscleKg'],
      message: '골격근량은 체중보다 클 수 없어요',
    });
  }
  if (
    m.bodyFatPercent !== null &&
    m.skeletalMuscleKg !== null &&
    (m.weightKg * m.bodyFatPercent) / 100 + m.skeletalMuscleKg > m.weightKg // 계산 중 반올림 없음
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['skeletalMuscleKg'],
      message: '체지방량과 골격근량의 합이 체중보다 커요',
    });
  }
});

// 2.8 Settings — soft delete하지 않으므로 deletedAt은 항상 null
export const SettingsBaseSchema = z.object({
  ...baseEntityShape,
  deletedAt: z.null(),
  defaultRestSec: intInRange(RANGES.defaultRestSec),
  weightUnit: WeightUnitSchema,
  weekStartsOn: z.literal(1),
});

export const SettingsSchema = SettingsBaseSchema.superRefine(checkBaseEntity);
