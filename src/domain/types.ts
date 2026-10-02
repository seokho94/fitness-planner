// 엔티티 타입 (T1 데이터 모델 9장). 필드 규칙은 T1 2장을 따른다.
import type {
  Equipment,
  MuscleGroup,
  SessionStatus,
  SetType,
  TrackingType,
  WeightUnit,
} from './enums';

export type UUID = string;
/** UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`) */
export type IsoDateTime = string;
/** 사용자 로컬 기준 `YYYY-MM-DD` */
export type LocalDate = string;
/** 저장 요일. `0=일, 1=월, …, 6=토` (T1 6장) */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface BaseEntity {
  id: UUID;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  deletedAt: IsoDateTime | null;
}

export interface Exercise extends BaseEntity {
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  trackingType: TrackingType;
  isCustom: boolean;
}

export interface Routine extends BaseEntity {
  name: string;
  note: string;
}

export interface RoutineExercise extends BaseEntity {
  routineId: UUID;
  exerciseId: UUID;
  orderIndex: number;
  targetSets: number;
  targetReps: number | null;
  targetWeight: number | null;
  targetDurationSec: number | null;
  restSec: number | null;
}

export interface WeeklyPlan extends BaseEntity {
  dayOfWeek: DayOfWeek;
  routineId: UUID;
}

export interface WorkoutSession extends BaseEntity {
  routineId: UUID | null;
  status: SessionStatus;
  startedAt: IsoDateTime;
  endedAt: IsoDateTime | null;
  note: string;
  restTimerEndsAt: IsoDateTime | null;
}

export interface WorkoutSet extends BaseEntity {
  sessionId: UUID;
  exerciseId: UUID;
  exerciseOrder: number;
  setOrder: number;
  setType: SetType;
  weight: number | null;
  reps: number | null;
  durationSec: number | null;
  rpe: number | null;
  isCompleted: boolean;
  completedAt: IsoDateTime | null;
}

export interface BodyMeasurement extends BaseEntity {
  measuredOn: LocalDate;
  weightKg: number;
  bodyFatPercent: number | null;
  skeletalMuscleKg: number | null;
  note: string;
}

export interface Settings extends BaseEntity {
  defaultRestSec: number;
  weightUnit: WeightUnit;
  weekStartsOn: 1;
}
