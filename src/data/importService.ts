// JSON 가져오기(복원) — 덮어쓰기 (T9 3장). 병합(F-IO-05)은 별도 작업에서 더한다.
import type { Table } from 'dexie';
import type { Clock } from '@/domain/clock';
import { ImportError } from '@/domain/backup/importErrors';
import {
  checkImportFileSize,
  validateBackupText,
  type ValidatedBackup,
} from '@/domain/backup/importValidation';
import { BACKUP_TABLE_NAMES } from '@/domain/backup/schema';
import type { BaseEntity, UUID } from '@/domain/types';
import { SCHEMA_VERSION, type FitnessDb } from './dexie/db';
import { ensureSeed } from './dexie/ensureSeed';
import { DexieSettingsRepository } from './dexie/settingsRepository';
import { seedExercises } from './seed/exerciseSeed';

/** 가져오기 방식. 병합은 F-IO-05에서 더한다 */
export type ImportMode = 'overwrite';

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
  /** 빈 settings를 기본값으로 만들 때 createdAt에 쓴다 */
  clock?: Clock;
}

/**
 * 8단계 덮어쓰기 (T9 3.6절). 8개 테이블을 한 `rw` 트랜잭션에서 비우고 파일 레코드를 넣은 뒤
 * 빠진 기본 운동과 빈 Settings를 채운다. 예외가 나면 IndexedDB가 모든 변경을 되돌리므로
 * 수동 롤백은 없다. 용량 부족은 QUOTA_EXCEEDED, 그 밖은 WRITE_FAILED로 던진다.
 */
export async function applyImport(
  db: FitnessDb,
  backup: ValidatedBackup,
  mode: ImportMode = 'overwrite',
  deps: ApplyImportDeps = {},
): Promise<void> {
  const meta = { schemaVersion: backup.schemaVersion, exportedAt: backup.exportedAt };
  try {
    await db.transaction('rw', db.tables, async () => {
      if (mode === 'overwrite') {
        await Promise.all(db.tables.map((table) => table.clear()));
        for (const name of BACKUP_TABLE_NAMES) {
          const rows = backup.data[name];
          // clear() 뒤라 bulkAdd를 쓴다. 예상치 못한 키 충돌도 예외로 드러나 롤백된다
          if (rows.length > 0) await (db[name] as Table<BaseEntity, UUID>).bulkAdd(rows);
        }
      }
      await ensureSeed(db);
      await new DexieSettingsRepository(db, deps).ensure();
    });
  } catch (error) {
    console.error('[import] 쓰기 실패, 롤백했어요', error);
    throw new ImportError(isQuotaExceeded(error) ? 'QUOTA_EXCEEDED' : 'WRITE_FAILED', {
      ...meta,
      cause: error,
    });
  }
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
