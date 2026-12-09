// JSON 가져오기(복원) — 덮어쓰기 (T9 3장)와 병합 (T9 6.2절, F-IO-05).
import type { Table } from 'dexie';
import { nowIso, type Clock } from '@/domain/clock';
import { ImportError, isImportError } from '@/domain/backup/importErrors';
import {
  checkImportFileSize,
  validateBackupText,
  type BackupDataV1,
  type ValidatedBackup,
} from '@/domain/backup/importValidation';
import { mergeBackupData } from '@/domain/backup/merge';
import { BACKUP_TABLE_NAMES } from '@/domain/backup/schema';
import type { BaseEntity, UUID } from '@/domain/types';
import { SCHEMA_VERSION, type FitnessDb } from './dexie/db';
import { ensureSeed } from './dexie/ensureSeed';
import { DexieSettingsRepository } from './dexie/settingsRepository';
import { seedExercises } from './seed/exerciseSeed';

/** 가져오기 방식 (T9 3.10절 A #3) */
export type ImportMode = 'merge' | 'overwrite';

/** 쓰기 결과. 병합은 결과 토스트에 쓸 추가·갱신 건수를 담는다(T9 3.7절) */
export type ImportResult =
  { mode: 'overwrite' } | { mode: 'merge'; added: number; updated: number };

/**
 * 2~6단계 (T9 3.1절). 크기 → 읽기·파싱 → 봉투 → 버전 → 레코드 → 파일 내부 규칙.
 * DB를 바꾸지 않는다. 실패하면 ImportError를 던진다.
 */
export async function prepareImport(file: Pick<Blob, 'size' | 'text'>): Promise<ValidatedBackup> {
  checkImportFileSize(file.size);
  let text: string;
  try {
    text = await file.text();
  } catch (error) {
    throw new ImportError('NOT_JSON', { cause: error });
  }
  return validateBackupText(text, {
    currentVersion: SCHEMA_VERSION,
    seedExercises: seedExercises(),
  });
}

export interface ApplyImportDeps {
  /** 빈 settings를 기본값으로 만들 때 createdAt에 쓰고, 병합 보정 시각으로 쓴다 */
  clock?: Clock;
}

const tableOf = (db: FitnessDb, name: (typeof BACKUP_TABLE_NAMES)[number]) =>
  db[name] as Table<BaseEntity, UUID>;

/**
 * 8단계 쓰기 (T9 3.6절). 8개 테이블을 한 `rw` 트랜잭션에서 쓴 뒤 빠진 기본 운동과 빈 Settings를 채운다.
 * - 덮어쓰기: 모두 비우고 파일 레코드를 넣는다.
 * - 병합: 기기 데이터를 읽어 6.2절 규칙으로 합치고 바뀐 레코드만 쓴다. 기기에 살아 있는 진행 중 세션이
 *   있으면 아무것도 쓰지 않고 SESSION_IN_PROGRESS를 던진다(데이터 모델 7.2절).
 * 예외가 나면 IndexedDB가 모든 변경을 되돌리므로 수동 롤백은 없다. 용량 부족은 QUOTA_EXCEEDED,
 * 그 밖은 WRITE_FAILED로 던진다.
 */
export async function applyImport(
  db: FitnessDb,
  backup: ValidatedBackup,
  mode: ImportMode = 'overwrite',
  deps: ApplyImportDeps = {},
): Promise<ImportResult> {
  const meta = { schemaVersion: backup.schemaVersion, exportedAt: backup.exportedAt };
  try {
    return await db.transaction('rw', db.tables, async (): Promise<ImportResult> => {
      let result: ImportResult = { mode: 'overwrite' };
      if (mode === 'overwrite') {
        await Promise.all(db.tables.map((table) => table.clear()));
        for (const name of BACKUP_TABLE_NAMES) {
          const rows = backup.data[name];
          // clear() 뒤라 bulkAdd를 쓴다. 예상치 못한 키 충돌도 예외로 드러나 롤백된다
          if (rows.length > 0) await tableOf(db, name).bulkAdd(rows);
        }
      } else {
        result = await mergeInto(db, backup.data, deps.clock);
      }
      await ensureSeed(db);
      await new DexieSettingsRepository(db, deps).ensure();
      return result;
    });
  } catch (error) {
    if (isImportError(error)) throw error;
    console.error('[import] 쓰기 실패, 롤백했어요', error);
    throw new ImportError(isQuotaExceeded(error) ? 'QUOTA_EXCEEDED' : 'WRITE_FAILED', {
      ...meta,
      cause: error,
    });
  }
}

/** 병합 (T9 6.2절). 읽기·비교·쓰기 모두 호출한 쪽 트랜잭션 안에서 한다 */
async function mergeInto(db: FitnessDb, file: BackupDataV1, clock?: Clock): Promise<ImportResult> {
  const inProgress = await db.workoutSessions
    .where('status')
    .equals('IN_PROGRESS')
    .filter((session) => session.deletedAt === null)
    .count();
  if (inProgress > 0) throw new ImportError('SESSION_IN_PROGRESS');

  const rows = await Promise.all(BACKUP_TABLE_NAMES.map((name) => tableOf(db, name).toArray()));
  const device = Object.fromEntries(
    BACKUP_TABLE_NAMES.map((name, i) => [name, rows[i]]),
  ) as unknown as BackupDataV1;
  const { writes, added, updated } = mergeBackupData(device, file, {
    now: nowIso(clock),
    seedExerciseIds: new Set(seedExercises().map((exercise) => exercise.id)),
  });
  for (const name of BACKUP_TABLE_NAMES) {
    const changed = writes[name];
    if (changed.length > 0) await tableOf(db, name).bulkPut(changed);
  }
  return { mode: 'merge', added, updated };
}

/** Dexie는 원래 오류를 `inner`에, bulk 오류는 `failures`에 담는다 */
export function isQuotaExceeded(error: unknown, depth = 0): boolean {
  if (depth > 5 || error === null || typeof error !== 'object') return false;
  const e = error as { name?: unknown; inner?: unknown; failures?: unknown };
  if (e.name === 'QuotaExceededError') return true;
  if (isQuotaExceeded(e.inner, depth + 1)) return true;
  const failures: unknown[] = Array.isArray(e.failures)
    ? e.failures
    : e.failures && typeof e.failures === 'object'
      ? Object.values(e.failures)
      : [];
  return failures.some((failure) => isQuotaExceeded(failure, depth + 1));
}
