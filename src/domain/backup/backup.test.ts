import { describe, expect, it } from 'vitest';
import { createMemoryPrefs } from '../platform/localPrefs';
import validV1 from './__fixtures__/valid-v1.json';
import { backupFileName } from './fileName';
import {
  backupReminder,
  LAST_BACKUP_AT_KEY,
  readLastBackupAt,
  recordLastBackupAt,
} from './lastBackup';
import {
  BACKUP_FORMAT,
  BACKUP_TABLE_NAMES,
  BackupEnvelopeSchema,
  BackupFileV1Schema,
  BackupTablesV1,
} from './schema';

const clone = <T>(value: T): T => structuredClone(value);

describe('백업 Zod 스키마 (T9 3.3절)', () => {
  it('T9 2.3절 예시 파일이 봉투와 v1 전체 스키마 검증을 통과한다', () => {
    expect(BackupEnvelopeSchema.safeParse(validV1).success).toBe(true);
    const parsed = BackupFileV1Schema.safeParse(validV1);
    expect(parsed.error?.issues).toBeUndefined();
    expect(Object.keys(parsed.data!.data)).toEqual([...BACKUP_TABLE_NAMES]);
  });

  it('예시 파일의 레코드를 하나씩 검사해도 모두 통과한다(가져오기 6-1단계 방식)', () => {
    for (const name of BACKUP_TABLE_NAMES) {
      for (const record of validV1.data[name]) {
        expect(BackupTablesV1[name].safeParse(record).success).toBe(true);
      }
    }
  });

  it('format이 없거나 다르면 봉투 검증에 실패한다', () => {
    const { format: _omit, ...noFormat } = clone(validV1);
    void _omit;
    expect(BackupEnvelopeSchema.safeParse(noFormat).success).toBe(false);
    expect(BackupEnvelopeSchema.safeParse({ ...validV1, format: 'other-app' }).success).toBe(false);
    expect(validV1.format).toBe(BACKUP_FORMAT);
  });

  it.each([0, -1, 1.5, '1'])('schemaVersion %s는 봉투 검증에 실패한다', (schemaVersion) => {
    expect(BackupEnvelopeSchema.safeParse({ ...validV1, schemaVersion }).success).toBe(false);
  });

  it('알 수 없는 최상위 키는 무시한다', () => {
    const parsed = BackupEnvelopeSchema.safeParse({ ...validV1, extra: true });
    expect(parsed.success).toBe(true);
    expect(parsed.data).not.toHaveProperty('extra');
  });

  it('data 테이블 배열이 하나라도 없으면 v1 전체 검증에 실패한다', () => {
    const file = clone(validV1) as { data: Record<string, unknown> };
    delete file.data.settings;
    expect(BackupFileV1Schema.safeParse(file).success).toBe(false);
  });

  it('레코드 값이 범위를 벗어나면 v1 전체 검증에 실패한다', () => {
    const file = clone(validV1);
    file.data.workoutSets[0]!.weight = 1500;
    expect(BackupFileV1Schema.safeParse(file).success).toBe(false);
  });
});

describe('파일명 (T9 2.4절)', () => {
  it('AC-IO01-3: KST 2026-09-24 21:10:00이면 fitness-planner-backup-20260924-211000.json', () => {
    // vitest.config.ts가 TZ=Asia/Seoul로 고정한다
    expect(backupFileName(new Date('2026-09-24T12:10:00.000Z'))).toBe(
      'fitness-planner-backup-20260924-211000.json',
    );
  });

  it('로컬 자정을 넘긴 UTC 시각은 로컬 날짜를 쓴다', () => {
    expect(backupFileName(new Date('2026-12-31T15:00:05.000Z'))).toBe(
      'fitness-planner-backup-20270101-000005.json',
    );
  });
});

describe('마지막 백업 시각 (T9 5.2절)', () => {
  it('기록한 시각을 UTC ISO 문자열로 읽는다', () => {
    const prefs = createMemoryPrefs();
    expect(readLastBackupAt(prefs)).toBeNull();
    recordLastBackupAt(prefs, new Date('2026-09-24T12:10:00.000Z'));
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBe('2026-09-24T12:10:00.000Z');
    expect(readLastBackupAt(prefs)).toBe('2026-09-24T12:10:00.000Z');
  });

  it('형식이 틀린 값은 없는 것으로 본다', () => {
    expect(readLastBackupAt(createMemoryPrefs({ [LAST_BACKUP_AT_KEY]: 'yesterday' }))).toBeNull();
  });
});

describe('백업 권장 경고 (T9 5.3절)', () => {
  const now = new Date('2026-10-07T09:00:00.000Z');
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

  it('기록이 없으면 백업 기록과 관계없이 경고하지 않는다', () => {
    expect(backupReminder({ lastBackupAt: null, hasRecords: false, now })).toBeNull();
    expect(backupReminder({ lastBackupAt: daysAgo(30), hasRecords: false, now })).toBeNull();
  });

  it('기록이 있고 백업한 적이 없으면 never', () => {
    expect(backupReminder({ lastBackupAt: null, hasRecords: true, now })).toEqual({
      kind: 'never',
    });
  });

  it('7일 이상 지났으면 지난 일수와 함께 stale, 7일 미만이면 경고하지 않는다', () => {
    expect(backupReminder({ lastBackupAt: daysAgo(8), hasRecords: true, now })).toEqual({
      kind: 'stale',
      days: 8,
    });
    expect(backupReminder({ lastBackupAt: daysAgo(7), hasRecords: true, now })).toEqual({
      kind: 'stale',
      days: 7,
    });
    expect(backupReminder({ lastBackupAt: daysAgo(6.9), hasRecords: true, now })).toBeNull();
  });
});
