// 입력 범위와 고정값 (T1 데이터 모델 2장, 4.4절)

export interface NumberRange {
  readonly min: number;
  readonly max: number;
}

/** 저장 범위. 양 끝을 포함한다. */
export const RANGES = {
  // WorkoutSet (2.6절, 4.4절)
  weight: { min: 0, max: 1000 },
  reps: { min: 1, max: 1000 },
  durationSec: { min: 1, max: 86400 },
  rpe: { min: 6, max: 10 },
  // RoutineExercise (2.3절)
  targetSets: { min: 1, max: 20 },
  targetReps: { min: 1, max: 100 },
  targetWeight: { min: 0, max: 1000 },
  targetDurationSec: { min: 1, max: 3600 },
  restSec: { min: 10, max: 600 },
  // BodyMeasurement (2.7절)
  weightKg: { min: 20, max: 300 },
  bodyFatPercent: { min: 1, max: 75 },
  skeletalMuscleKg: { min: 5, max: 100 },
  // Settings (2.8절)
  defaultRestSec: { min: 10, max: 600 },
} as const satisfies Record<string, NumberRange>;

/** RPE 입력 단위 (2.6절) */
export const RPE_STEP = 0.5;

/** 문자열 길이 상한 (2장) */
export const TEXT_LIMITS = {
  exerciseName: { min: 1, max: 50 },
  routineName: { min: 1, max: 50 },
  routineNote: { min: 0, max: 500 },
  sessionNote: { min: 0, max: 1000 },
  measurementNote: { min: 0, max: 200 },
} as const satisfies Record<string, NumberRange>;

/** Exercise.secondaryMuscles 최대 개수 (2.1절) */
export const MAX_SECONDARY_MUSCLES = 5;

/** BodyMeasurement.measuredOn 하한 (2.7절, I-08) */
export const MIN_MEASURED_ON = '2000-01-01';

/** 입력 스테퍼 설정 (4.4절). 스테퍼 min은 입력 편의용이며 저장 값은 RANGES를 따른다. */
export const STEPPERS = {
  weight: { min: 0, max: 1000, step: 2.5 },
  reps: { min: 0, max: 1000, step: 1 },
  durationSec: { min: 0, max: 86400, step: 15 },
  targetWeight: { min: 0, max: 1000, step: 2.5 },
} as const;

/** Settings 고정 id (2.8절, T4 4.1절 #0 예약) */
export const SETTINGS_ID = '0192a000-0000-7000-8000-000000000000';

/** Settings 기본값 (2.8절) */
export const DEFAULT_SETTINGS = {
  defaultRestSec: 90,
  weightUnit: 'KG',
  weekStartsOn: 1,
} as const;

/** RoutineExercise 목표 기본값 (2.3절) */
export const DEFAULT_ROUTINE_EXERCISE_TARGETS = {
  targetSets: 3,
  targetReps: 10,
  targetDurationSec: 60,
} as const;
