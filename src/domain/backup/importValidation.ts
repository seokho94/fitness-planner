// 가져오기 검증 (T9 3.1절 2~6단계). DB를 건드리지 않는 순수 함수만 둔다.
// 하나라도 실패하면 ImportError를 던지고, 다 통과해야 쓰기 단계로 넘어간다(T9 3.5절 전부 아니면 전무).
import type { z } from 'zod';
import { SETTINGS_ID } from '../constants';
import type { TrackingType } from '../enums';
import { normalizeName } from '../exerciseName';
import { checkRoutineExerciseTrackingFields, checkSetTrackingFields } from '../schemas/tracking';
import type {
  BodyMeasurement,
  Exercise,
  Routine,
  RoutineExercise,
  Settings,
  WeeklyPlan,
  WorkoutSession,
  WorkoutSet,
} from '../types';
import { BACKUP_TABLE_LABELS, fieldLabel, topicParticle } from './fieldLabels';
import { ImportError, MAX_IMPORT_ISSUES, type ImportIssue } from './importErrors';
import { BackupMigrationError, migrateBackupData, type BackupMigration } from './migrations';
import {
  BACKUP_FORMAT,
  BACKUP_TABLE_NAMES,
  BackupEnvelopeSchema,
  BackupTablesV1,
  type BackupTableName,
} from './schema';

/** 가져올 수 있는 파일 크기 상한 50 MB (T9 3.1절 2단계) */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

export interface BackupDataV1 {
  exercises: Exercise[];
  routines: Routine[];
  routineExercises: RoutineExercise[];
  weeklyPlans: WeeklyPlan[];
  workoutSessions: WorkoutSession[];
  workoutSets: WorkoutSet[];
  bodyMeasurements: BodyMeasurement[];
  settings: Settings[];
}

/** 방식 선택 시트 미리보기 (T9 3.10절 A #2). 살아 있는 레코드 기준 */
export interface BackupPreview {
  completedSessions: number;
  completedSets: number;
  routines: number;
  bodyMeasurements: number;
}

/** 검증을 모두 통과한 파일. 레코드는 Zod 출력(알 수 없는 필드 제거)이다 */
export interface ValidatedBackup {
  /** 파일에 적힌 버전(마이그레이션 전) */
  schemaVersion: number;
  exportedAt: string;
  data: BackupDataV1;
  /** 테이블별 레코드 수(soft delete 포함) */
  counts: Record<BackupTableName, number>;
  preview: BackupPreview;
}

export interface BackupValidationOptions {
  /** 앱의 현재 스키마 버전 */
  currentVersion: number;
  /** 앱 기본 운동 시드. 파일에 없는 운동 참조를 허용하고 trackingType을 찾는 데 쓴다(T9 3.4절) */
  seedExercises: readonly Pick<Exercise, 'id' | 'trackingType'>[];
  /** 기본값 BACKUP_MIGRATIONS. 테스트에서 바꾼다 */
  migrations?: Readonly<Record<number, BackupMigration>>;
}

/** 2단계: 크기 확인. 넘으면 읽지 않는다 */
export function checkImportFileSize(size: number): void {
  if (size > MAX_IMPORT_BYTES) throw new ImportError('FILE_TOO_LARGE');
}

/** 3~6단계: 파싱, 봉투, 버전, 레코드, 파일 내부 규칙 */
export function validateBackupText(
  text: string,
  options: BackupValidationOptions,
): ValidatedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new ImportError('NOT_JSON', { cause: error });
  }
  return validateBackupValue(raw, options);
}

export function validateBackupValue(
  raw: unknown,
  options: BackupValidationOptions,
): ValidatedBackup {
  // 4단계: format을 먼저 보고, 맞는 파일이면 버전 오류를 구분한다
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) throw new ImportError('NOT_BACKUP');
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version <= 0) {
    throw new ImportError('VERSION_INVALID');
  }
  const envelope = BackupEnvelopeSchema.safeParse(raw);
  if (!envelope.success) throw new ImportError('NOT_BACKUP', { cause: envelope.error });
  const { schemaVersion, exportedAt, counts } = envelope.data;
  const meta = { schemaVersion, exportedAt };

  // 5단계: 버전 확인 (3.2절). 더 새 파일은 레코드를 보지 않는다
  if (schemaVersion > options.currentVersion) {
    throw new ImportError('VERSION_TOO_NEW', {
      ...meta,
      fileVersion: schemaVersion,
      appVersion: options.currentVersion,
    });
  }
  let data = envelope.data.data;
  if (schemaVersion < options.currentVersion) {
    try {
      data = migrateBackupData(data, schemaVersion, options.currentVersion, options.migrations);
    } catch (error) {
      if (!(error instanceof BackupMigrationError)) throw error;
      console.error('[import] 마이그레이션 실패', error);
      throw new ImportError('MIGRATION_FAILED', { ...meta, cause: error });
    }
  }

  // 6-1단계: 레코드마다 safeParse
  const records = validateRecords(data);
  if (records.issues.length > 0) {
    throw new ImportError('RECORD_INVALID', {
      ...meta,
      issues: records.issues,
      totalRecords: records.totalRecords,
      invalidRecords: records.invalidRecords,
    });
  }
  const parsed = records.data;

  // 6-2단계: 파일 내부 규칙 (3.4절). counts는 파일에 적힌 값(마이그레이션 전 기준)과 비교한다
  const issues = checkIntegrity(parsed, options.seedExercises);
  if (counts && schemaVersion === options.currentVersion)
    issues.push(...checkCounts(parsed, counts));
  if (issues.length > 0) {
    throw new ImportError('INTEGRITY', { ...meta, issues: issues.slice(0, MAX_IMPORT_ISSUES) });
  }

  return {
    schemaVersion,
    exportedAt,
    data: parsed,
    counts: Object.fromEntries(
      BACKUP_TABLE_NAMES.map((name) => [name, parsed[name].length]),
    ) as Record<BackupTableName, number>,
    preview: previewOf(parsed),
  };
}

// ---------------------------------------------------------------------------
// 6-1단계

interface RecordValidation {
  data: BackupDataV1;
  issues: ImportIssue[];
  totalRecords: number;
  invalidRecords: number;
}

function validateRecords(data: Record<string, unknown>): RecordValidation {
  const issues: ImportIssue[] = [];
  const out: Record<string, unknown[]> = {};
  let totalRecords = 0;
  let invalidRecords = 0;
  const push = (issue: ImportIssue) => {
    if (issues.length < MAX_IMPORT_ISSUES) issues.push(issue);
  };

  for (const table of BACKUP_TABLE_NAMES) {
    const rows = data[table];
    if (!Array.isArray(rows)) {
      const message = `${BACKUP_TABLE_LABELS[table]} 목록이 없어요`;
      push({ table, index: null, id: null, path: '', message, detail: message });
      invalidRecords++;
      continue;
    }
    totalRecords += rows.length;
    const schema: z.ZodType = BackupTablesV1[table];
    const parsedRows: unknown[] = [];
    rows.forEach((row: unknown, index) => {
      const result = schema.safeParse(row);
      if (result.success) {
        parsedRows.push(result.data);
        return;
      }
      invalidRecords++;
      const id = isObject(row) && typeof row.id === 'string' ? row.id : null;
      for (const zodIssue of result.error.issues) {
        push({
          table,
          index,
          id,
          path: zodIssue.path.map(String).join('.'),
          message: zodIssueMessage(zodIssue, row),
          detail: zodIssue.message,
        });
      }
    });
    out[table] = parsedRows;
  }
  return { data: out as unknown as BackupDataV1, issues, totalRecords, invalidRecords };
}

/** Zod issue → 3.8절 문구 */
export function zodIssueMessage(issue: z.core.$ZodIssue, record: unknown): string {
  const label = fieldLabel(issue.path);
  const particle = topicParticle(label);
  switch (issue.code) {
    case 'invalid_type':
      return valueAt(record, issue.path) === undefined
        ? `${label} 값이 필요해요`
        : `${label} 형식이 올바르지 않아요`;
    case 'too_big':
      return `${label}${particle} ${String(issue.maximum)}${unitOf(issue.origin)} 이하여야 해요`;
    case 'too_small':
      return `${label}${particle} ${String(issue.minimum)}${unitOf(issue.origin)} 이상이어야 해요`;
    case 'invalid_value':
      return `${label} 값(${String(valueAt(record, issue.path))})을 알 수 없어요`;
    case 'custom':
      return issue.message;
    default:
      return `${label} 형식이 올바르지 않아요`;
  }
}

function unitOf(origin: string): string {
  if (origin === 'string') return '자';
  if (origin === 'array' || origin === 'set') return '개';
  return '';
}

function valueAt(record: unknown, path: readonly PropertyKey[]): unknown {
  let current = record;
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<PropertyKey, unknown>)[key];
  }
  return current;
}

// ---------------------------------------------------------------------------
// 6-2단계 (3.4절)

type Issues = ImportIssue[];

function issueOf(
  table: BackupTableName,
  index: number | null,
  id: string | null,
  path: string,
  message: string,
): ImportIssue {
  return { table, index, id, path, message, detail: message };
}

const isAlive = (record: { deletedAt: string | null }) => record.deletedAt === null;

/** 같은 키를 가진 두 번째 레코드부터 오류로 남긴다 */
function checkUnique<T extends { id: string }>(
  issues: Issues,
  table: BackupTableName,
  rows: readonly T[],
  keyOf: (row: T) => string | null,
  path: string,
  message: string,
): void {
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    const key = keyOf(row);
    if (key === null) return;
    if (seen.has(key)) issues.push(issueOf(table, index, row.id, path, message));
    seen.add(key);
  });
}

export function checkIntegrity(
  data: BackupDataV1,
  seedExercises: readonly Pick<Exercise, 'id' | 'trackingType'>[],
): ImportIssue[] {
  const issues: Issues = [];

  // 테이블 안 id 중복 없음(전체)
  for (const table of BACKUP_TABLE_NAMES) {
    const rows: readonly { id: string }[] = data[table];
    checkUnique(issues, table, rows, (row) => row.id, 'id', 'id가 중복돼요');
  }

  // 참조 무결성(전체). 운동은 파일에 없어도 앱 시드에 있으면 통과한다
  const trackingTypes = new Map<string, TrackingType>();
  for (const e of seedExercises) trackingTypes.set(e.id, e.trackingType);
  for (const e of data.exercises) trackingTypes.set(e.id, e.trackingType);
  const routineIds = new Set(data.routines.map((r) => r.id));
  const sessionIds = new Set(data.workoutSessions.map((s) => s.id));
  const missing = (what: string, id: string) => `연결된 ${what}을 찾을 수 없어요 (${id})`;

  data.routineExercises.forEach((item, index) => {
    if (!routineIds.has(item.routineId)) {
      issues.push(
        issueOf('routineExercises', index, item.id, 'routineId', missing('루틴', item.routineId)),
      );
    }
    const trackingType = trackingTypes.get(item.exerciseId);
    if (trackingType === undefined) {
      issues.push(
        issueOf('routineExercises', index, item.id, 'exerciseId', missing('운동', item.exerciseId)),
      );
      return;
    }
    for (const field of checkRoutineExerciseTrackingFields(item, trackingType)) {
      issues.push(issueOf('routineExercises', index, item.id, field.path, field.message));
    }
  });
  data.weeklyPlans.forEach((plan, index) => {
    if (!routineIds.has(plan.routineId)) {
      issues.push(
        issueOf('weeklyPlans', index, plan.id, 'routineId', missing('루틴', plan.routineId)),
      );
    }
  });
  data.workoutSessions.forEach((session, index) => {
    if (session.routineId !== null && !routineIds.has(session.routineId)) {
      issues.push(
        issueOf(
          'workoutSessions',
          index,
          session.id,
          'routineId',
          missing('루틴', session.routineId),
        ),
      );
    }
  });
  data.workoutSets.forEach((set, index) => {
    if (!sessionIds.has(set.sessionId)) {
      issues.push(
        issueOf('workoutSets', index, set.id, 'sessionId', missing('세션', set.sessionId)),
      );
    }
    const trackingType = trackingTypes.get(set.exerciseId);
    if (trackingType === undefined) {
      issues.push(
        issueOf('workoutSets', index, set.id, 'exerciseId', missing('운동', set.exerciseId)),
      );
      return;
    }
    // trackingType별 필드 규칙(전체)
    for (const field of checkSetTrackingFields(set, trackingType)) {
      issues.push(issueOf('workoutSets', index, set.id, field.path, field.message));
    }
  });

  // 살아 있는 것끼리의 규칙
  let inProgress = 0;
  data.workoutSessions.forEach((session, index) => {
    if (!isAlive(session) || session.status !== 'IN_PROGRESS') return;
    inProgress++;
    if (inProgress > 1) {
      issues.push(
        issueOf('workoutSessions', index, session.id, 'status', '진행 중 세션이 2개 이상이에요'),
      );
    }
  });
  checkUnique(
    issues,
    'routineExercises',
    data.routineExercises,
    (item) => (isAlive(item) ? `${item.routineId}/${item.exerciseId}` : null),
    'exerciseId',
    '같은 루틴에 같은 운동이 2번 들어 있어요',
  );
  checkUnique(
    issues,
    'weeklyPlans',
    data.weeklyPlans,
    (plan) => (isAlive(plan) ? String(plan.dayOfWeek) : null),
    'dayOfWeek',
    '같은 요일에 루틴이 2개 배정돼 있어요',
  );
  checkUnique(
    issues,
    'bodyMeasurements',
    data.bodyMeasurements,
    (m) => (isAlive(m) ? m.measuredOn : null),
    'measuredOn',
    '같은 날짜 측정 기록이 2개예요',
  );
  checkUnique(
    issues,
    'exercises',
    data.exercises,
    (e) => (isAlive(e) ? normalizeName(e.name) : null),
    'name',
    '같은 이름의 운동이 2개예요',
  );

  // settings 0~1개(전체). 앱은 고정 id로만 읽으므로 다른 id면 복원한 설정이 쓰이지 않는다(T1 2.8절)
  data.settings.forEach((settings, index) => {
    if (index > 0) {
      issues.push(issueOf('settings', index, settings.id, '', '설정이 2개 이상이에요'));
    } else if (settings.id !== SETTINGS_ID) {
      issues.push(issueOf('settings', index, settings.id, 'id', '설정 id가 앱과 달라요'));
    }
  });
  return issues;
}

/** counts가 있으면 배열 길이와 같아야 한다. 없는 키는 비교하지 않는다 */
function checkCounts(data: BackupDataV1, counts: Record<string, number>): ImportIssue[] {
  const issues: Issues = [];
  for (const table of BACKUP_TABLE_NAMES) {
    const expected = counts[table];
    if (expected !== undefined && expected !== data[table].length) {
      issues.push(issueOf(table, null, null, 'counts', '파일이 잘렸거나 손상됐어요'));
    }
  }
  return issues;
}

function previewOf(data: BackupDataV1): BackupPreview {
  return {
    completedSessions: data.workoutSessions.filter((s) => isAlive(s) && s.status === 'COMPLETED')
      .length,
    completedSets: data.workoutSets.filter((s) => isAlive(s) && s.isCompleted).length,
    routines: data.routines.filter(isAlive).length,
    bodyMeasurements: data.bodyMeasurements.filter(isAlive).length,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
