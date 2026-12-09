// 전체 데이터 JSON 내보내기 (T9 2장)와 장애 화면 비상 내보내기 (LC 4.3절)
import Dexie, { type DexieOptions } from 'dexie';
import { systemClock, type Clock } from '@/domain/clock';
import { backupFileName } from '@/domain/backup/fileName';
import { recordLastBackupAt } from '@/domain/backup/lastBackup';
import {
  BACKUP_FORMAT,
  BACKUP_TABLE_NAMES,
  BackupFileV1Schema,
  type BackupFile,
  type BackupTableName,
} from '@/domain/backup/schema';
import type { LocalPrefs } from '@/domain/platform/localPrefs';
import type { AppInfoPort, ExportResult, FilePort } from '@/platform/types';
import { DB_NAME, SCHEMA_VERSION, type TableName } from './dexie/db';

// 백업 data 키와 Dexie 테이블 이름이 어긋나면 타입 오류가 난다(T9 2.2절 "키 이름은 테이블 이름과 같다").
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const tableNamesMatch: Same<TableName, BackupTableName> = true;
void tableNamesMatch;

export interface BackupExportDeps {
  files: FilePort;
  appInfo: AppInfoPort;
  prefs: LocalPrefs;
  clock?: Clock;
}

export interface BackupExportOutcome {
  /** 'cancelled'면 lastBackupAt을 바꾸지 않았다 */
  result: ExportResult;
  fileName: string;
  /**
   * 자체 검사 결과(T9 2.1절). false여도 파일은 내보냈다. 화면은 경고 토스트를 띄운다.
   * 비상 내보내기에서 저장된 버전이 현재 버전과 다르면 검사하지 않으므로 true다(LC 4.3절 3번).
   */
  selfCheckPassed: boolean;
}

/**
 * 모든 테이블을 하나의 읽기 트랜잭션으로 읽는다. soft delete된 레코드도 그대로 담는다(I-39).
 * 키 순서는 BACKUP_TABLE_NAMES를 따르고, 그 밖의 테이블(이전 버전 DB)은 뒤에 붙인다.
 */
export async function readAllTables(db: Dexie): Promise<Record<string, unknown[]>> {
  const order = new Map<string, number>(BACKUP_TABLE_NAMES.map((name, index) => [name, index]));
  const tables = [...db.tables].sort(
    (a, b) => (order.get(a.name) ?? order.size) - (order.get(b.name) ?? order.size),
  );
  const rows = await db.transaction('r', tables, () =>
    Promise.all(tables.map((table) => table.toArray())),
  );
  return Object.fromEntries(tables.map((table, index) => [table.name, rows[index]]));
}

/** T9 2.2절 구조. 값 변환은 하지 않는다. */
export function buildBackupFile(input: {
  data: Record<string, unknown[]>;
  schemaVersion: number;
  exportedAt: Date;
  app: BackupFile['app'];
}): BackupFile {
  const { data } = input;
  return {
    format: BACKUP_FORMAT,
    schemaVersion: input.schemaVersion,
    exportedAt: input.exportedAt.toISOString(),
    app: input.app,
    counts: Object.fromEntries(Object.entries(data).map(([name, rows]) => [name, rows.length])),
    data,
  };
}

/** 현재 버전 파일의 자체 검사. 오류 상세는 콘솔에만 남긴다(T9 2.1절). */
function selfCheck(file: BackupFile): boolean {
  if (file.schemaVersion !== SCHEMA_VERSION) return true;
  const parsed = BackupFileV1Schema.safeParse(file);
  if (!parsed.success) {
    console.warn('[backup] 내보낸 데이터가 백업 스키마와 맞지 않아요', parsed.error.issues);
  }
  return parsed.success;
}

async function exportFrom(
  db: Dexie,
  schemaVersion: number,
  deps: BackupExportDeps,
): Promise<BackupExportOutcome> {
  const clock = deps.clock ?? systemClock;
  const data = await readAllTables(db);
  const { version, platform } = await deps.appInfo.get();
  const exportedAt = clock.now();
  const file = buildBackupFile({ data, schemaVersion, exportedAt, app: { version, platform } });
  const selfCheckPassed = selfCheck(file);
  const fileName = backupFileName(exportedAt);

  const result = await deps.files.exportFile({
    fileName,
    mimeType: 'application/json',
    content: JSON.stringify(file),
  });
  // 'saved'(웹 다운로드)와 'shared'(Android 공유 시트)는 백업한 것으로 본다(T9 4.2절)
  if (result !== 'cancelled') recordLastBackupAt(deps.prefs, exportedAt);
  return { result, fileName, selfCheckPassed };
}

/**
 * 일반 내보내기 (T9 2장). 열린 앱 DB를 읽는다.
 * 읽기·파일 쓰기에 실패하면 reject하고 lastBackupAt은 바뀌지 않는다.
 */
export function exportBackup(db: Dexie, deps: BackupExportDeps): Promise<BackupExportOutcome> {
  return exportFrom(db, SCHEMA_VERSION, deps);
}

export interface EmergencyExportOptions
  extends BackupExportDeps, Pick<DexieOptions, 'indexedDB' | 'IDBKeyRange'> {
  /** 기본값 DB_NAME. 테스트에서 바꾼다 */
  dbName?: string;
}

/**
 * 비상 내보내기 (LC 4.3절). 앱 DB를 열지 못한 화면 B·C에서 쓴다.
 * 스키마를 선언하지 않은 별도 Dexie 인스턴스로 저장된 버전·테이블 그대로 열고,
 * `schemaVersion`은 저장된 DB 버전을 쓴다. 열기에 실패하면(DB가 없을 때 포함) reject한다.
 */
export async function emergencyExport(
  options: EmergencyExportOptions,
): Promise<BackupExportOutcome> {
  const { dbName = DB_NAME, indexedDB, IDBKeyRange, ...deps } = options;
  const dexieOptions: DexieOptions = {};
  if (indexedDB) dexieOptions.indexedDB = indexedDB;
  if (IDBKeyRange) dexieOptions.IDBKeyRange = IDBKeyRange;

  const db = new Dexie(dbName, dexieOptions);
  try {
    await db.open();
    // Dexie 내부 버전은 스키마 버전 × 10이다(LC 5.2절)
    return await exportFrom(db, Math.floor(db.verno), deps);
  } finally {
    db.close();
  }
}
