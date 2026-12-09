// 백업 파일 마이그레이션 (T9 3.2절, LC 5장). Dexie upgrade()와 같은 변환을 JSON data에 대해 메모리에서 한다.

/** 버전 v 파일의 data를 v+1 모양으로 바꾸는 순수 함수 */
export type BackupMigration = (data: Record<string, unknown>) => Record<string, unknown>;

/**
 * `BACKUP_MIGRATIONS[v]`는 v → v+1 변환이다. 스키마 버전을 올릴 때마다 같은 버전의 항목을 더하고,
 * Dexie upgrade()와 같은 레코드 변환 함수를 쓴다. v1 앱에는 더 낮은 버전이 없어 비어 있다.
 */
export const BACKUP_MIGRATIONS: Readonly<Record<number, BackupMigration>> = {};

export class BackupMigrationError extends Error {
  readonly fromVersion: number;

  constructor(fromVersion: number, cause?: unknown) {
    super(`백업 파일을 버전 ${fromVersion}에서 ${fromVersion + 1}로 바꾸지 못했어요`, { cause });
    this.name = 'BackupMigrationError';
    this.fromVersion = fromVersion;
  }
}

/** from → to 순서로 적용한다. 변환이 없거나 예외가 나면 BackupMigrationError를 던진다. */
export function migrateBackupData(
  data: Record<string, unknown>,
  from: number,
  to: number,
  migrations: Readonly<Record<number, BackupMigration>> = BACKUP_MIGRATIONS,
): Record<string, unknown> {
  let current = data;
  for (let version = from; version < to; version++) {
    const migrate = migrations[version];
    if (!migrate) throw new BackupMigrationError(version);
    try {
      current = migrate(current);
    } catch (error) {
      throw new BackupMigrationError(version, error);
    }
  }
  return current;
}
