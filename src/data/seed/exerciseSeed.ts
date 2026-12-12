// 기본 운동 시드 v1 (T4 5·6장, T3 3.3절). 값은 `exercises.v1.json`에 있고 여기서는 타입과 저장 형태만 붙인다.
import type { Equipment, MuscleGroup, TrackingType } from '../../domain/enums';
import type { Exercise, IsoDateTime, UUID } from '../../domain/types';
import seedFile from './exercises.v1.json';

/** 시드 JSON의 한 행. `code`·`nameEn`은 시드 관리용이라 DB에 넣지 않는다(T4 4.2절). */
export interface ExerciseSeedRow {
  id: UUID;
  code: string;
  name: string;
  nameEn: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  trackingType: TrackingType;
}

export interface ExerciseSeedFile {
  version: number;
  /** 이 시드 버전의 모든 기본 운동이 쓰는 `createdAt`·`updatedAt` 고정값(T4 6장, I-03) */
  seededAt: IsoDateTime;
  exercises: ExerciseSeedRow[];
}

// JSON 값은 문자열로 읽히므로 열거값 검사는 시드 단위 테스트가 맡는다(T3 3.3절 "검증").
export const EXERCISE_SEED: ExerciseSeedFile = seedFile as ExerciseSeedFile;

/** 시드 행을 저장할 Exercise로 바꾼다 */
export function toSeedExercise(row: ExerciseSeedRow, seededAt: IsoDateTime): Exercise {
  return {
    id: row.id,
    name: row.name,
    primaryMuscle: row.primaryMuscle,
    secondaryMuscles: [...row.secondaryMuscles],
    equipment: row.equipment,
    trackingType: row.trackingType,
    isCustom: false,
    createdAt: seededAt,
    updatedAt: seededAt,
    deletedAt: null,
  };
}

/** DB에 넣을 기본 운동 전체 */
export function seedExercises(seed: ExerciseSeedFile = EXERCISE_SEED): Exercise[] {
  return seed.exercises.map((row) => toSeedExercise(row, seed.seededAt));
}
