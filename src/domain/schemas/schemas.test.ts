import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { SETTINGS_ID } from '../constants';
import type { TrackingType } from '../enums';
import type {
  BaseEntity,
  BodyMeasurement,
  Exercise,
  RoutineExercise,
  Settings,
  WeeklyPlan,
  WorkoutSession,
  WorkoutSet,
} from '../types';
import {
  BodyMeasurementSchema,
  ExerciseSchema,
  RoutineExerciseSchema,
  RoutineSchema,
  SettingsSchema,
  WeeklyPlanSchema,
  WorkoutSessionSchema,
  WorkoutSetSchema,
  checkSetTrackingFields,
  routineExerciseSchemaFor,
  workoutSetSchemaFor,
} from './index';

const ID_A = '0192a000-0000-7000-8000-000000000001';
const ID_B = '01999a3c-1b2d-7e4f-8a5b-6c7d8e9f0a1b';
const ID_C = '01999a3c-1b2d-7e4f-9a5b-6c7d8e9f0a1c';
const T0 = '2026-10-01T09:00:00.000Z';
const T1 = '2026-10-01T10:00:00.000Z';

const base: BaseEntity = { id: ID_B, createdAt: T0, updatedAt: T0, deletedAt: null };

const exercise: Exercise = {
  ...base,
  name: '바벨 벤치프레스',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['TRICEPS', 'SHOULDERS'],
  equipment: 'BARBELL',
  trackingType: 'WEIGHT_REPS',
  isCustom: true,
};

const routineExercise: RoutineExercise = {
  ...base,
  routineId: ID_A,
  exerciseId: ID_C,
  orderIndex: 0,
  targetSets: 3,
  targetReps: 10,
  targetWeight: 60,
  targetDurationSec: null,
  restSec: null,
};

const session: WorkoutSession = {
  ...base,
  routineId: null,
  status: 'IN_PROGRESS',
  startedAt: T0,
  endedAt: null,
  note: '',
  restTimerEndsAt: T1,
};

const set: WorkoutSet = {
  ...base,
  sessionId: ID_A,
  exerciseId: ID_C,
  exerciseOrder: 0,
  setOrder: 0,
  setType: 'NORMAL',
  weight: 60,
  reps: 10,
  durationSec: null,
  rpe: null,
  isCompleted: true,
  completedAt: T1,
};

const measurement: BodyMeasurement = {
  ...base,
  measuredOn: '2026-10-01',
  weightKg: 75,
  bodyFatPercent: 18.5,
  skeletalMuscleKg: 33.2,
  note: '',
};

const settings: Settings = {
  ...base,
  id: SETTINGS_ID,
  defaultRestSec: 90,
  weightUnit: 'KG',
  weekStartsOn: 1,
};

/** 검사 실패 시 오류가 난 경로 목록 */
function failedPaths(schema: z.ZodType, value: unknown): string[] {
  const result = schema.safeParse(value);
  expect(result.success).toBe(false);
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
}

describe('엔티티 스키마 — 정상 값 통과', () => {
  it('각 엔티티의 정상 값을 통과시키고 결과 타입이 엔티티 타입과 맞는다', () => {
    const parsedExercise: Exercise = ExerciseSchema.parse(exercise);
    const parsedPlan: WeeklyPlan = WeeklyPlanSchema.parse({
      ...base,
      dayOfWeek: 0,
      routineId: ID_A,
    });
    const parsedRoutineExercise: RoutineExercise = RoutineExerciseSchema.parse(routineExercise);
    const parsedSession: WorkoutSession = WorkoutSessionSchema.parse(session);
    const parsedSet: WorkoutSet = WorkoutSetSchema.parse(set);
    const parsedMeasurement: BodyMeasurement = BodyMeasurementSchema.parse(measurement);
    const parsedSettings: Settings = SettingsSchema.parse(settings);

    expect(parsedExercise).toEqual(exercise);
    expect(parsedPlan.dayOfWeek).toBe(0);
    expect(parsedRoutineExercise).toEqual(routineExercise);
    expect(parsedSession).toEqual(session);
    expect(parsedSet).toEqual(set);
    expect(parsedMeasurement).toEqual(measurement);
    expect(parsedSettings).toEqual(settings);
    expect(RoutineSchema.parse({ ...base, name: '  상체 A  ', note: '' }).name).toBe('상체 A');
  });
});

describe('공통 필드', () => {
  it('대문자 UUID, 오프셋 있는 시각, updatedAt < createdAt을 거부한다', () => {
    expect(
      failedPaths(RoutineSchema, { ...base, id: ID_B.toUpperCase(), name: 'A', note: '' }),
    ).toEqual(['id']);
    expect(
      failedPaths(RoutineSchema, {
        ...base,
        createdAt: '2026-10-01T18:00:00.000+09:00',
        name: 'A',
        note: '',
      }),
    ).toContain('createdAt');
    expect(
      failedPaths(RoutineSchema, {
        ...base,
        updatedAt: '2026-09-30T00:00:00.000Z',
        name: 'A',
        note: '',
      }),
    ).toEqual(['updatedAt']);
  });
});

describe('범위 위반 거부 (T1 2장, 4.4절)', () => {
  it.each<[string, number]>([
    ['weight', -0.5],
    ['weight', 1000.5],
    ['weight', 60.125],
    ['reps', 0],
    ['reps', 1001],
    ['reps', 8.5],
    ['durationSec', 0],
    ['durationSec', 86401],
    ['rpe', 5.5],
    ['rpe', 10.5],
    ['rpe', 7.3],
  ])('WorkoutSet.%s = %s 거부', (field, value) => {
    expect(failedPaths(WorkoutSetSchema, { ...set, [field]: value })).toContain(field);
  });

  it.each<[string, number]>([
    ['weight', 0],
    ['weight', 1000],
    ['reps', 1],
    ['reps', 1000],
    ['durationSec', 1],
    ['durationSec', 86400],
    ['rpe', 6],
    ['rpe', 8.5],
    ['rpe', 10],
  ])('WorkoutSet.%s = %s 경계값 통과', (field, value) => {
    expect(WorkoutSetSchema.safeParse({ ...set, [field]: value }).success).toBe(true);
  });

  it('미완료 세트라도 reps·durationSec의 0은 거부하고 null은 통과시킨다 (I-05)', () => {
    const incomplete = { ...set, isCompleted: false, completedAt: null };

    expect(failedPaths(WorkoutSetSchema, { ...incomplete, reps: 0 })).toEqual(['reps']);
    expect(failedPaths(WorkoutSetSchema, { ...incomplete, durationSec: 0 })).toEqual([
      'durationSec',
    ]);
    expect(WorkoutSetSchema.safeParse({ ...incomplete, weight: null, reps: null }).success).toBe(
      true,
    );
  });

  it('완료 여부와 completedAt이 어긋나면 거부한다', () => {
    expect(failedPaths(WorkoutSetSchema, { ...set, completedAt: null })).toEqual(['completedAt']);
    expect(failedPaths(WorkoutSetSchema, { ...set, isCompleted: false })).toEqual(['completedAt']);
  });

  it('RoutineExercise 목표값 범위를 거부한다', () => {
    expect(failedPaths(RoutineExerciseSchema, { ...routineExercise, targetSets: 21 })).toEqual([
      'targetSets',
    ]);
    expect(failedPaths(RoutineExerciseSchema, { ...routineExercise, targetReps: 101 })).toEqual([
      'targetReps',
    ]);
    expect(
      failedPaths(RoutineExerciseSchema, { ...routineExercise, targetWeight: 1000.5 }),
    ).toEqual(['targetWeight']);
    expect(failedPaths(RoutineExerciseSchema, { ...routineExercise, restSec: 5 })).toEqual([
      'restSec',
    ]);
    expect(failedPaths(RoutineExerciseSchema, { ...routineExercise, orderIndex: -1 })).toEqual([
      'orderIndex',
    ]);
  });

  it('Settings.defaultRestSec는 10~600초다', () => {
    expect(failedPaths(SettingsSchema, { ...settings, defaultRestSec: 9 })).toEqual([
      'defaultRestSec',
    ]);
    expect(failedPaths(SettingsSchema, { ...settings, defaultRestSec: 601 })).toEqual([
      'defaultRestSec',
    ]);
    expect(failedPaths(SettingsSchema, { ...settings, weekStartsOn: 0 })).toEqual(['weekStartsOn']);
    expect(failedPaths(SettingsSchema, { ...settings, deletedAt: T1 })).toEqual(['deletedAt']);
  });

  it('WeeklyPlan.dayOfWeek는 0~6 정수다', () => {
    expect(failedPaths(WeeklyPlanSchema, { ...base, dayOfWeek: 7, routineId: ID_A })).toEqual([
      'dayOfWeek',
    ]);
  });

  it('Exercise 이름 길이·보조 부위 규칙을 거부한다', () => {
    expect(failedPaths(ExerciseSchema, { ...exercise, name: '   ' })).toEqual(['name']);
    expect(failedPaths(ExerciseSchema, { ...exercise, name: '가'.repeat(51) })).toEqual(['name']);
    expect(failedPaths(ExerciseSchema, { ...exercise, secondaryMuscles: ['CHEST'] })).toEqual([
      'secondaryMuscles',
    ]);
    expect(failedPaths(ExerciseSchema, { ...exercise, secondaryMuscles: ['ABS', 'ABS'] })).toEqual([
      'secondaryMuscles',
    ]);
    expect(failedPaths(ExerciseSchema, { ...exercise, primaryMuscle: 'NECK' })).toEqual([
      'primaryMuscle',
    ]);
  });

  it('WorkoutSession 상태별 endedAt·restTimerEndsAt 규칙을 거부한다', () => {
    const completed = { ...session, status: 'COMPLETED', endedAt: T1, restTimerEndsAt: null };

    expect(WorkoutSessionSchema.safeParse(completed).success).toBe(true);
    expect(failedPaths(WorkoutSessionSchema, { ...completed, endedAt: null })).toEqual(['endedAt']);
    expect(
      failedPaths(WorkoutSessionSchema, { ...completed, endedAt: '2026-10-01T08:00:00.000Z' }),
    ).toEqual(['endedAt']);
    expect(failedPaths(WorkoutSessionSchema, { ...completed, restTimerEndsAt: T1 })).toEqual([
      'restTimerEndsAt',
    ]);
    expect(failedPaths(WorkoutSessionSchema, { ...session, endedAt: T1 })).toEqual(['endedAt']);
  });

  it('BodyMeasurement 범위·측정일 하한·체성분 합계를 거부한다 (I-08)', () => {
    expect(failedPaths(BodyMeasurementSchema, { ...measurement, weightKg: 19.99 })).toContain(
      'weightKg',
    );
    expect(failedPaths(BodyMeasurementSchema, { ...measurement, weightKg: 300.01 })).toContain(
      'weightKg',
    );
    expect(failedPaths(BodyMeasurementSchema, { ...measurement, skeletalMuscleKg: 4.9 })).toContain(
      'skeletalMuscleKg',
    );
    expect(failedPaths(BodyMeasurementSchema, { ...measurement, bodyFatPercent: 18.55 })).toEqual([
      'bodyFatPercent',
    ]);
    expect(
      failedPaths(BodyMeasurementSchema, { ...measurement, measuredOn: '1999-12-31' }),
    ).toEqual(['measuredOn']);
    expect(
      failedPaths(BodyMeasurementSchema, { ...measurement, measuredOn: '2026-02-30' }),
    ).toEqual(['measuredOn']);
    // 50 kg, 체지방 40 % → 체지방량 20 kg. 골격근 30 kg까지만 허용
    const light = { ...measurement, weightKg: 50, bodyFatPercent: 40 };
    expect(BodyMeasurementSchema.safeParse({ ...light, skeletalMuscleKg: 30 }).success).toBe(true);
    expect(failedPaths(BodyMeasurementSchema, { ...light, skeletalMuscleKg: 30.01 })).toEqual([
      'skeletalMuscleKg',
    ]);
    expect(
      failedPaths(BodyMeasurementSchema, {
        ...light,
        bodyFatPercent: null,
        skeletalMuscleKg: 50.5,
      }),
    ).toEqual(['skeletalMuscleKg']);
  });
});

describe('기록 유형별 필수·null 규칙 (T1 4.1절)', () => {
  const blank = { weight: null, reps: null, durationSec: null };

  it.each<[TrackingType, Partial<WorkoutSet>]>([
    ['WEIGHT_REPS', { weight: 0, reps: 1 }],
    ['REPS_ONLY', { reps: 12 }],
    ['DURATION', { durationSec: 60 }],
  ])('%s 완료 세트는 유형 필드만 채우면 통과한다', (trackingType, values) => {
    expect(
      workoutSetSchemaFor(trackingType).safeParse({ ...set, ...blank, ...values }).success,
    ).toBe(true);
  });

  it.each<[TrackingType, Partial<WorkoutSet>, string[]]>([
    ['WEIGHT_REPS', { reps: 10 }, ['weight']],
    ['WEIGHT_REPS', { weight: 60 }, ['reps']],
    ['REPS_ONLY', {}, ['reps']],
    ['DURATION', {}, ['durationSec']],
  ])('%s 완료 세트에서 필수 필드가 null이면 거부한다', (trackingType, values, paths) => {
    expect(failedPaths(workoutSetSchemaFor(trackingType), { ...set, ...blank, ...values })).toEqual(
      paths,
    );
  });

  it.each<[TrackingType, Partial<WorkoutSet>, string[]]>([
    ['WEIGHT_REPS', { durationSec: 60 }, ['durationSec']],
    ['REPS_ONLY', { weight: 20 }, ['weight']],
    ['REPS_ONLY', { durationSec: 30 }, ['durationSec']],
    ['DURATION', { weight: 0 }, ['weight']],
    ['DURATION', { reps: 1 }, ['reps']],
  ])('%s 세트의 유형 밖 필드는 미완료라도 null이어야 한다', (trackingType, values, paths) => {
    const incomplete = { ...set, ...blank, isCompleted: false, completedAt: null, ...values };

    expect(failedPaths(workoutSetSchemaFor(trackingType), incomplete)).toEqual(paths);
  });

  it('미완료 세트는 필수 필드가 비어 있어도 통과한다', () => {
    const incomplete = { ...set, ...blank, isCompleted: false, completedAt: null };

    expect(workoutSetSchemaFor('WEIGHT_REPS').safeParse(incomplete).success).toBe(true);
    expect(workoutSetSchemaFor('DURATION').safeParse(incomplete).success).toBe(true);
  });

  it('유형별 스키마도 범위 위반을 거부한다', () => {
    const duration = { ...set, ...blank, durationSec: 86401 };

    expect(failedPaths(workoutSetSchemaFor('DURATION'), duration)).toContain('durationSec');
  });

  it('checkSetTrackingFields는 Repository에서 쓸 수 있도록 문제 목록을 돌려준다', () => {
    expect(checkSetTrackingFields({ ...blank, reps: 10, isCompleted: true }, 'REPS_ONLY')).toEqual(
      [],
    );
    expect(
      checkSetTrackingFields({ ...blank, weight: 20, isCompleted: false }, 'DURATION'),
    ).toEqual([{ path: 'weight', message: '시간 기록 운동에는 중량을 넣을 수 없어요' }]);
  });

  it('RoutineExercise 목표 필드도 기록 유형 규칙을 따른다 (T1 2.3절)', () => {
    const targets = { targetReps: null, targetWeight: null, targetDurationSec: null };

    expect(routineExerciseSchemaFor('WEIGHT_REPS').safeParse(routineExercise).success).toBe(true);
    expect(
      routineExerciseSchemaFor('DURATION').safeParse({
        ...routineExercise,
        ...targets,
        targetDurationSec: 60,
      }).success,
    ).toBe(true);
    expect(
      failedPaths(routineExerciseSchemaFor('WEIGHT_REPS'), {
        ...routineExercise,
        targetReps: null,
      }),
    ).toEqual(['targetReps']);
    expect(failedPaths(routineExerciseSchemaFor('REPS_ONLY'), routineExercise)).toEqual([
      'targetWeight',
    ]);
    expect(failedPaths(routineExerciseSchemaFor('DURATION'), routineExercise)).toEqual([
      'targetReps',
      'targetWeight',
      'targetDurationSec',
    ]);
  });
});
