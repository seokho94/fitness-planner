// 열거값 (T1 데이터 모델 1.4절). 코드값 순서는 문서 순서를 그대로 지킨다.
// 저장은 표시 문자열이 아니라 이 코드값으로 한다(T1 1.2절).

export const MUSCLE_GROUPS = [
  'CHEST',
  'BACK',
  'SHOULDERS',
  'BICEPS',
  'TRICEPS',
  'FOREARMS',
  'ABS',
  'QUADRICEPS',
  'HAMSTRINGS',
  'GLUTES',
  'CALVES',
  'FULL_BODY',
  'CARDIO',
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENTS = [
  'BARBELL',
  'DUMBBELL',
  'MACHINE',
  'CABLE',
  'KETTLEBELL',
  'BODYWEIGHT',
  'BAND',
  'OTHER',
] as const;
export type Equipment = (typeof EQUIPMENTS)[number];

export const TRACKING_TYPES = ['WEIGHT_REPS', 'REPS_ONLY', 'DURATION'] as const;
export type TrackingType = (typeof TRACKING_TYPES)[number];

export const SESSION_STATUSES = ['IN_PROGRESS', 'COMPLETED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SET_TYPES = ['NORMAL', 'WARMUP'] as const;
export type SetType = (typeof SET_TYPES)[number];

/** MVP는 `KG`만 쓴다(Q-5). */
export const WEIGHT_UNITS = ['KG'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];
