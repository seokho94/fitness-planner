// 백업 파일 스키마 (T9 2.2절, 3.3절). 내보내기 자체 검사와 가져오기가 같이 쓴다.
import { z } from 'zod';
import { IsoDateTimeSchema } from '../schemas/common';
import {
  BodyMeasurementSchema,
  ExerciseSchema,
  RoutineExerciseSchema,
  RoutineSchema,
  SettingsSchema,
  WeeklyPlanSchema,
  WorkoutSessionSchema,
  WorkoutSetSchema,
} from '../schemas/entities';

/** 이 앱의 백업 파일 식별자(고정) */
export const BACKUP_FORMAT = 'my-fitness-planner-backup';

/** `data` 키. Dexie 테이블 이름(T1 3.1절)과 같고, 파일 안 키 순서도 이 순서다(T9 2.2절). */
export const BACKUP_TABLE_NAMES = [
  'exercises',
  'routines',
  'routineExercises',
  'weeklyPlans',
  'workoutSessions',
  'workoutSets',
  'bodyMeasurements',
  'settings',
] as const;
export type BackupTableName = (typeof BACKUP_TABLE_NAMES)[number];

/**
 * 4단계 봉투. `data` 안쪽은 아직 검사하지 않는다(버전마다 모양이 다를 수 있음).
 * 알 수 없는 최상위 키는 무시한다(Zod 기본 strip).
 */
export const BackupEnvelopeSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int().positive(),
  exportedAt: IsoDateTimeSchema,
  app: z.object({ version: z.string(), platform: z.string() }).partial().optional(),
  counts: z.record(z.string(), z.number().int().nonnegative()).optional(),
  data: z.record(z.string(), z.unknown()),
});
export type BackupEnvelope = z.infer<typeof BackupEnvelopeSchema>;

/**
 * 6-1단계 현재 버전(v1) 레코드 스키마. 레코드마다 safeParse해 몇 번째 레코드인지 알 수 있게 쓴다.
 * trackingType별 규칙, 참조, 중복 금지는 레코드 하나로 판단할 수 없어 6-2단계(3.4절)에서 검사한다.
 */
export const BackupTablesV1 = {
  exercises: ExerciseSchema,
  routines: RoutineSchema,
  routineExercises: RoutineExerciseSchema,
  weeklyPlans: WeeklyPlanSchema,
  workoutSessions: WorkoutSessionSchema,
  workoutSets: WorkoutSetSchema,
  bodyMeasurements: BodyMeasurementSchema,
  settings: SettingsSchema,
} as const satisfies Record<BackupTableName, z.ZodType>;

/** v1 백업 파일 전체. 봉투와 8개 테이블 배열을 한 번에 검사한다(내보내기 자체 검사, 테스트). */
export const BackupFileV1Schema = BackupEnvelopeSchema.extend({
  app: z.object({ version: z.string(), platform: z.enum(['web', 'android']) }),
  counts: z.object(
    Object.fromEntries(
      BACKUP_TABLE_NAMES.map((name) => [name, z.number().int().nonnegative()]),
    ) as Record<BackupTableName, z.ZodNumber>,
  ),
  data: z.object({
    exercises: z.array(BackupTablesV1.exercises),
    routines: z.array(BackupTablesV1.routines),
    routineExercises: z.array(BackupTablesV1.routineExercises),
    weeklyPlans: z.array(BackupTablesV1.weeklyPlans),
    workoutSessions: z.array(BackupTablesV1.workoutSessions),
    workoutSets: z.array(BackupTablesV1.workoutSets),
    bodyMeasurements: z.array(BackupTablesV1.bodyMeasurements),
    settings: z.array(BackupTablesV1.settings),
  }),
});
export type BackupFileV1 = z.infer<typeof BackupFileV1Schema>;

/** 내보내기가 만드는 파일. 비상 내보내기는 이전 버전 테이블을 담을 수 있어 레코드 모양을 정하지 않는다. */
export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  app: { version: string; platform: 'web' | 'android' };
  counts: Record<string, number>;
  data: Record<string, unknown[]>;
}
