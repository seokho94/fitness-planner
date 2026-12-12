import { IDBKeyRange } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixedClock } from '@/domain/clock';
import validV1 from '@/domain/backup/__fixtures__/valid-v1.json';
import { LAST_BACKUP_AT_KEY } from '@/domain/backup/lastBackup';
import { BACKUP_TABLE_NAMES, BackupFileV1Schema, type BackupFileV1 } from '@/domain/backup/schema';
import { createMemoryPrefs, type LocalPrefs } from '@/domain/platform/localPrefs';
import type { WorkoutSession, WorkoutSet } from '@/domain/types';
import { createFakePlatform, type FakePlatform } from '@/platform/fake';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import { emergencyExport, exportBackup, type BackupExportDeps } from './backupService';
import type { FitnessDb } from './dexie/db';

// KST 2026-09-24 21:10:00 (vitest.config.ts가 TZ=Asia/Seoul로 고정한다)
const EXPORTED_AT = '2026-09-24T12:10:00.000Z';
const FILE_NAME = 'fitness-planner-backup-20260924-211000.json';

let env: TestDbEnv;
let db: FitnessDb;
let platform: FakePlatform;
let prefs: LocalPrefs;

/** T9 2.3절 예시 파일의 레코드 8개 테이블을 DB에 넣는다 */
async function seedExample(target: FitnessDb) {
  await target.transaction('rw', target.tables, async () => {
    for (const name of BACKUP_TABLE_NAMES) {
      await target.table(name).bulkAdd(structuredClone(validV1.data[name]));
    }
  });
}

function deps(overrides: Partial<BackupExportDeps> = {}): BackupExportDeps {
  return {
    files: platform.files,
    appInfo: platform.appInfo,
    prefs,
    clock: fixedClock(EXPORTED_AT),
    ...overrides,
  };
}

function exportedFile(index = 0): BackupFileV1 {
  return JSON.parse(platform.files.exported[index]!.content) as BackupFileV1;
}

beforeEach(() => {
  env = createTestDbEnv();
  db = env.open();
  platform = createFakePlatform();
  prefs = createMemoryPrefs();
});

afterEach(() => {
  env.close();
  vi.restoreAllMocks();
});

describe('exportBackup (T9 2장)', () => {
  it('AC-IO01-1: 2.2절 구조로 8개 테이블을 모두 담고 soft delete된 세트도 deletedAt과 함께 들어간다', async () => {
    await seedExample(db);

    const outcome = await exportBackup(db, deps());

    expect(outcome).toEqual({ result: 'saved', fileName: FILE_NAME, selfCheckPassed: true });
    const [input] = platform.files.exported;
    expect(input!.mimeType).toBe('application/json');
    // 들여쓰기 없는 한 줄 (T9 2.1절 3번)
    expect(input!.content).not.toContain('\n');

    const file = exportedFile();
    expect(Object.keys(file)).toEqual([
      'format',
      'schemaVersion',
      'exportedAt',
      'app',
      'counts',
      'data',
    ]);
    expect(Object.keys(file.data)).toEqual([...BACKUP_TABLE_NAMES]);
    expect(BackupFileV1Schema.safeParse(file).success).toBe(true);

    const deleted = file.data.workoutSets.find((s) => s.deletedAt !== null);
    expect(deleted).toMatchObject({
      id: '01997a20-3c30-7dbb-b598-cdef05430009',
      deletedAt: '2026-09-21T11:05:00.000Z',
    });
    expect(file.counts.workoutSets).toBe(3);
  });

  it('예시 파일과 같은 데이터를 내보내면 봉투(app 제외)와 data가 예시와 같다', async () => {
    await seedExample(db);
    await exportBackup(db, deps());

    const file = exportedFile();
    expect(file.format).toBe(validV1.format);
    expect(file.schemaVersion).toBe(validV1.schemaVersion);
    expect(file.exportedAt).toBe(validV1.exportedAt);
    expect(file.counts).toEqual(validV1.counts);
    for (const name of BACKUP_TABLE_NAMES) {
      expect([...file.data[name]].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
        [...validV1.data[name]].sort((a, b) => a.id.localeCompare(b.id)),
      );
    }
    expect(file.app).toEqual({ version: expect.any(String) as string, platform: 'web' });
  });

  it('soft delete된 운동·루틴·체성분도 빠지지 않는다 (I-39)', async () => {
    await seedExample(db);
    const at = '2026-09-23T00:00:00.000Z';
    await db.routines.update(validV1.data.routines[0]!.id, { deletedAt: at, updatedAt: at });
    await db.bodyMeasurements.update(validV1.data.bodyMeasurements[0]!.id, {
      deletedAt: at,
      updatedAt: at,
    });

    await exportBackup(db, deps());

    const file = exportedFile();
    expect(file.data.routines).toHaveLength(1);
    expect(file.data.routines[0]!.deletedAt).toBe(at);
    expect(file.data.bodyMeasurements[0]!.deletedAt).toBe(at);
  });

  it('AC-IO01-2: DURATION 운동 완료 세트는 durationSec 값과 weight·reps null로 들어간다', async () => {
    await seedExample(db);
    await exportBackup(db, deps());

    const file = exportedFile();
    const exercise = file.data.exercises.find((e) => e.trackingType === 'DURATION');
    expect(exercise).toBeDefined();
    const set = file.data.workoutSets.find((s) => s.exerciseId === exercise!.id && s.isCompleted);
    expect(set).toMatchObject({ durationSec: 30, weight: null, reps: null });
  });

  it('AC-IO01-3: 파일명은 로컬 시각, exportedAt은 UTC다', async () => {
    await exportBackup(db, deps());

    expect(platform.files.exported[0]!.fileName).toBe(FILE_NAME);
    expect(exportedFile().exportedAt).toBe(EXPORTED_AT);
  });

  it('AC-IO01-6: 웹 다운로드(saved)면 마지막 백업 시각이 지금으로 바뀐다', async () => {
    await exportBackup(db, deps());
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBe(EXPORTED_AT);
  });

  it('AC-IO01-4: Android 공유(shared)도 백업한 것으로 보고 마지막 백업 시각을 바꾼다', async () => {
    platform = createFakePlatform({ kind: 'android', exportResult: 'shared' });
    const outcome = await exportBackup(db, deps());

    expect(outcome.result).toBe('shared');
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBe(EXPORTED_AT);
  });

  it('AC-IO01-5: 공유 시트를 닫으면(cancelled) 마지막 백업 시각이 바뀌지 않는다', async () => {
    prefs.set(LAST_BACKUP_AT_KEY, '2026-09-01T00:00:00.000Z');
    platform = createFakePlatform({ kind: 'android', exportResult: 'cancelled' });

    const outcome = await exportBackup(db, deps());

    expect(outcome.result).toBe('cancelled');
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBe('2026-09-01T00:00:00.000Z');
  });

  it('AC-IO01-7: 진행 중 세션과 그 세트, restTimerEndsAt이 들어간다', async () => {
    await seedExample(db);
    const session: WorkoutSession = {
      id: '01997a30-0000-7000-8000-000000000001',
      createdAt: '2026-09-24T11:50:00.000Z',
      updatedAt: '2026-09-24T12:09:00.000Z',
      deletedAt: null,
      routineId: null,
      status: 'IN_PROGRESS',
      startedAt: '2026-09-24T11:50:00.000Z',
      endedAt: null,
      note: '',
      restTimerEndsAt: '2026-09-24T12:10:30.000Z',
    };
    const set: WorkoutSet = {
      id: '01997a30-0000-7000-8000-000000000002',
      createdAt: '2026-09-24T11:50:00.000Z',
      updatedAt: '2026-09-24T12:09:00.000Z',
      deletedAt: null,
      sessionId: session.id,
      exerciseId: validV1.data.exercises[0]!.id,
      exerciseOrder: 0,
      setOrder: 0,
      setType: 'NORMAL',
      weight: 60,
      reps: 8,
      durationSec: null,
      rpe: null,
      isCompleted: true,
      completedAt: '2026-09-24T12:09:00.000Z',
    };
    await db.workoutSessions.add(session);
    await db.workoutSets.add(set);

    await exportBackup(db, deps());

    const file = exportedFile();
    expect(file.data.workoutSessions.find((s) => s.id === session.id)).toEqual(session);
    expect(file.data.workoutSets.find((s) => s.id === set.id)).toEqual(set);
  });

  it('빈 DB도 data 키 8개를 모두 담고 스키마 검증을 통과한다', async () => {
    await exportBackup(db, deps());

    const file = exportedFile();
    expect(Object.keys(file.data)).toHaveLength(8);
    expect(Object.values(file.counts)).toEqual(Array(8).fill(0));
    expect(BackupFileV1Schema.safeParse(file).success).toBe(true);
  });

  it('자체 검사에 실패해도 내보내기는 막지 않는다 (T9 2.1절 "백업이 우선")', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await seedExample(db);
    await db.workoutSets.update(validV1.data.workoutSets[0]!.id, { weight: 1500 });

    const outcome = await exportBackup(db, deps());

    expect(outcome).toMatchObject({ result: 'saved', selfCheckPassed: false });
    expect(platform.files.exported).toHaveLength(1);
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBe(EXPORTED_AT);
    expect(warn).toHaveBeenCalled();
  });

  it('파일 저장이 실패하면 reject하고 마지막 백업 시각을 바꾸지 않는다', async () => {
    platform = createFakePlatform({ failOn: ['files.exportFile'] });

    await expect(exportBackup(db, deps())).rejects.toThrow();
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBeNull();
  });

  it('모든 테이블을 하나의 읽기 트랜잭션으로 읽는다 (T9 2.1절 2번)', async () => {
    const transaction = vi.spyOn(db, 'transaction');
    await exportBackup(db, deps());

    expect(transaction).toHaveBeenCalledOnce();
    const [mode, tables] = transaction.mock.calls[0]! as unknown as [string, { name: string }[]];
    expect(mode).toBe('r');
    expect(tables.map((t) => t.name)).toEqual([...BACKUP_TABLE_NAMES]);
  });
});

describe('emergencyExport (LC 4.3절)', () => {
  const emergency = (overrides: Partial<BackupExportDeps> = {}) =>
    emergencyExport({
      ...deps(overrides),
      dbName: env.name,
      indexedDB: env.indexedDB,
      IDBKeyRange,
    });

  it('스키마를 선언하지 않은 별도 인스턴스로 열어 저장된 버전·테이블 그대로 내보낸다', async () => {
    await seedExample(db);
    db.close();

    const outcome = await emergency();

    expect(outcome).toEqual({ result: 'saved', fileName: FILE_NAME, selfCheckPassed: true });
    const file = exportedFile();
    expect(file.schemaVersion).toBe(1);
    expect(Object.keys(file.data)).toEqual([...BACKUP_TABLE_NAMES]);
    expect(BackupFileV1Schema.safeParse(file).success).toBe(true);
    expect(prefs.get(LAST_BACKUP_AT_KEY)).toBe(EXPORTED_AT);
  });

  it('DB가 없으면 reject하고 빈 DB를 만들지 않는다', async () => {
    db.close();
    const missing = emergencyExport({
      ...deps(),
      dbName: `${env.name}-missing`,
      indexedDB: env.indexedDB,
      IDBKeyRange,
    });

    await expect(missing).rejects.toThrow();
    const names = (await env.indexedDB.databases()).map((d) => d.name);
    expect(names).not.toContain(`${env.name}-missing`);
    expect(platform.files.exported).toHaveLength(0);
  });

  it('저장된 버전이 현재 버전과 다르면 자체 검사를 하지 않고 그 버전 그대로 내보낸다', async () => {
    // 현재 버전과 테이블 모양이 다른 DB(버전 2)를 흉내 낸다
    const otherEnv = createTestDbEnv();
    const other = otherEnv.open({
      version: 2,
      versions: [{ version: 2, stores: { settings: 'id', notes: 'id' } }],
    });
    await other.table('notes').add({ id: 'n1', text: '규칙과 맞지 않는 레코드' });
    other.close();

    const outcome = await emergencyExport({
      ...deps(),
      dbName: otherEnv.name,
      indexedDB: otherEnv.indexedDB,
      IDBKeyRange,
    });

    expect(outcome.selfCheckPassed).toBe(true);
    const file = exportedFile() as unknown as {
      schemaVersion: number;
      data: Record<string, unknown[]>;
    };
    expect(file.schemaVersion).toBe(2);
    expect(Object.keys(file.data)).toEqual(['settings', 'notes']);
  });
});
