import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixedClock } from '@/domain/clock';
import brokenReference from '@/domain/backup/__fixtures__/broken-reference.json';
import notJsonText from '@/domain/backup/__fixtures__/not-json.json?raw';
import recordErrors from '@/domain/backup/__fixtures__/record-errors.json';
import validV1 from '@/domain/backup/__fixtures__/valid-v1.json';
import versionTooNew from '@/domain/backup/__fixtures__/version-too-new.json';
import { ImportError, importErrorMessage } from '@/domain/backup/importErrors';
import { BACKUP_TABLE_NAMES } from '@/domain/backup/schema';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import type { Exercise } from '@/domain/types';
import { createFakePlatform } from '@/platform/fake';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import { exportBackup } from './backupService';
import type { FitnessDb } from './dexie/db';
import { ensureSeed } from './dexie/ensureSeed';
import { applyImport, isQuotaExceeded, prepareImport } from './importService';
import { seedExercises } from './seed/exerciseSeed';

const SEED_COUNT = seedExercises().length;
const BENCH_ID = '0192a000-0000-7000-8000-000000000001';

let env: TestDbEnv;
let db: FitnessDb;

beforeEach(() => {
  env = createTestDbEnv();
  db = env.open();
});

afterEach(() => {
  env.close();
  vi.restoreAllMocks();
});

function fileOf(value: unknown): Blob {
  return new Blob([typeof value === 'string' ? value : JSON.stringify(value)], {
    type: 'application/json',
  });
}

async function snapshot(target: FitnessDb): Promise<Record<string, unknown[]>> {
  const entries = await Promise.all(
    BACKUP_TABLE_NAMES.map(async (name) => [name, await target.table(name).toArray()] as const),
  );
  return Object.fromEntries(entries);
}

const byId = (rows: unknown[]) =>
  [...(rows as { id: string }[])].sort((a, b) => a.id.localeCompare(b.id));

/** 기기에 원래 있던 데이터: 시드 + 예시 파일과 다른 루틴·체성분 */
async function seedDevice(target: FitnessDb): Promise<void> {
  await ensureSeed(target);
  await target.routines.add({
    id: '01990000-1111-7000-8000-000000000001',
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
    deletedAt: null,
    name: '기기 루틴',
    note: '',
  });
  await target.bodyMeasurements.add({
    id: '01990000-1111-7000-8000-000000000002',
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
    deletedAt: null,
    measuredOn: '2026-07-01',
    weightKg: 80,
    bodyFatPercent: null,
    skeletalMuscleKg: null,
    note: '',
  });
}

async function importError(run: () => Promise<unknown>): Promise<ImportError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof ImportError) return error;
    throw error;
  }
  throw new Error('ImportError가 나지 않았어요');
}

describe('prepareImport', () => {
  it('AC-IO02-17: 51 MB 파일은 읽지 않고 FILE_TOO_LARGE', async () => {
    const text = vi.fn(() => Promise.resolve('{}'));

    const error = await importError(() => prepareImport({ size: 51 * 1024 * 1024, text }));

    expect(error.code).toBe('FILE_TOO_LARGE');
    expect(text).not.toHaveBeenCalled();
  });

  it('AC-IO02-2: JSON이 아닌 파일은 NOT_JSON', async () => {
    const error = await importError(() => prepareImport(fileOf(notJsonText)));

    expect(error.code).toBe('NOT_JSON');
  });

  it('AC-IO02-8: 파일과 앱 시드 어디에도 없는 운동을 세트가 가리키면 INTEGRITY', async () => {
    const error = await importError(() => prepareImport(fileOf(brokenReference)));

    expect(error.code).toBe('INTEGRITY');
    expect(error.issues[0]!.message).toContain('연결된 운동을 찾을 수 없어요');
  });

  it('세트의 운동이 파일에는 없고 앱 시드에만 있으면 통과한다', async () => {
    const file = structuredClone(validV1);
    file.data.exercises = file.data.exercises.filter((e) => e.id !== BENCH_ID);
    file.counts.exercises = file.data.exercises.length;

    await expect(prepareImport(fileOf(file))).resolves.toMatchObject({ schemaVersion: 1 });
  });
});

describe('라운드트립 (T9 8장)', () => {
  it('내보내기 → DB 초기화 → 가져오기를 하면 8개 테이블 데이터가 같다', async () => {
    await seedDevice(db);
    await db.transaction('rw', db.tables, async () => {
      for (const name of BACKUP_TABLE_NAMES) {
        const rows = structuredClone(validV1.data[name]).filter(
          (row) => !(name === 'exercises' && row.id === BENCH_ID), // 시드에 이미 있음
        );
        await db.table(name).bulkAdd(rows);
      }
    });
    const before = await snapshot(db);
    const platform = createFakePlatform();
    await exportBackup(db, {
      files: platform.files,
      appInfo: platform.appInfo,
      prefs: createMemoryPrefs(),
    });
    const exported = platform.files.exported[0]!.content;

    // DB 초기화: 새 기기
    const fresh = createTestDbEnv().open();
    try {
      const backup = await prepareImport(fileOf(exported));
      await applyImport(fresh, backup);

      const after = await snapshot(fresh);
      for (const name of BACKUP_TABLE_NAMES) {
        expect(byId(after[name]!), name).toEqual(byId(before[name]!));
      }
    } finally {
      fresh.close();
    }
  });
});

describe('applyImport — 덮어쓰기 (T9 3.6절)', () => {
  it('AC-IO02-1: 빈 기기에 덮어쓰면 8개 테이블이 파일과 같다(빠진 기본 운동은 시드로 채운다)', async () => {
    const backup = await prepareImport(fileOf(validV1));

    await applyImport(db, backup);

    const after = await snapshot(db);
    for (const name of BACKUP_TABLE_NAMES) {
      const rows =
        name === 'exercises'
          ? after[name]!.filter((row) =>
              validV1.data.exercises.some((e) => e.id === (row as { id: string }).id),
            )
          : after[name]!;
      expect(byId(rows), name).toEqual(byId(validV1.data[name]));
    }
    expect(after.exercises).toHaveLength(SEED_COUNT + 1);
  });

  it('기존 데이터는 지우고 파일 내용으로 바꾼다', async () => {
    await seedDevice(db);

    await applyImport(db, await prepareImport(fileOf(validV1)));

    expect(await db.routines.toArray()).toEqual(validV1.data.routines);
    expect(await db.bodyMeasurements.toArray()).toEqual(validV1.data.bodyMeasurements);
  });

  it('AC-IO02-15: 빠진 기본 운동은 시드로 다시 채우고 파일에 있던 기본 운동은 바꾸지 않는다', async () => {
    const file = structuredClone(validV1);
    // 파일 쪽 기본 운동은 시드와 다른 시각을 갖는다
    const fileBench = file.data.exercises.find((e) => e.id === BENCH_ID)!;
    fileBench.updatedAt = '2026-08-02T09:00:00.000Z';

    await applyImport(db, await prepareImport(fileOf(file)));

    expect(await db.exercises.get(BENCH_ID)).toEqual(fileBench);
    const seedIds = seedExercises().map((e) => e.id);
    expect((await db.exercises.bulkGet(seedIds)).every(Boolean)).toBe(true);
  });

  it('AC-IO02-16: settings가 빈 배열이면 기본값(defaultRestSec=90)으로 만든다', async () => {
    const file = structuredClone(validV1);
    file.data.settings = [];
    file.counts.settings = 0;

    await applyImport(db, await prepareImport(fileOf(file)), 'overwrite', {
      clock: fixedClock('2026-12-09T00:00:00.000Z'),
    });

    const settings = await db.settings.toArray();
    expect(settings).toHaveLength(1);
    expect(settings[0]).toMatchObject({
      id: validV1.data.settings[0]!.id,
      defaultRestSec: 90,
      createdAt: '2026-12-09T00:00:00.000Z',
    });
  });
});

describe('전부 아니면 전무 (T9 3.5절)', () => {
  it('레코드 하나가 범위 오류인 파일은 RECORD_INVALID이고 기존 데이터는 그대로다', async () => {
    await seedDevice(db);
    const before = await snapshot(db);

    const error = await importError(async () => {
      await applyImport(db, await prepareImport(fileOf(recordErrors)));
    });

    expect(error.code).toBe('RECORD_INVALID');
    expect(await snapshot(db)).toEqual(before);
  });

  it('AC-IO02-4: schemaVersion이 앱보다 높은 파일은 VERSION_TOO_NEW이고 기존 데이터는 그대로다', async () => {
    await seedDevice(db);
    const before = await snapshot(db);

    const error = await importError(async () => {
      await applyImport(db, await prepareImport(fileOf(versionTooNew)));
    });

    expect(error.code).toBe('VERSION_TOO_NEW');
    expect(importErrorMessage(error)).toContain('파일 버전 2 / 이 앱 버전 1');
    expect(await snapshot(db)).toEqual(before);
  });
});

describe('롤백 (T9 3.6절)', () => {
  it('AC-IO02-11: 세 번째 테이블 bulkAdd에서 예외가 나면 8개 테이블이 가져오기 전과 같고 WRITE_FAILED', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await seedDevice(db);
    const before = await snapshot(db);
    const backup = await prepareImport(fileOf(validV1));
    vi.spyOn(db.routineExercises, 'bulkAdd').mockRejectedValue(new Error('쓰기 실패'));

    const error = await importError(() => applyImport(db, backup));

    expect(error.code).toBe('WRITE_FAILED');
    expect(importErrorMessage(error)).toBe('가져오는 중 문제가 생겼어요. 다시 시도해 주세요.');
    expect(await snapshot(db)).toEqual(before);
  });

  it('AC-IO02-12: 쓰기 중 QuotaExceededError면 롤백하고 QUOTA_EXCEEDED', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await seedDevice(db);
    const before = await snapshot(db);
    const backup = await prepareImport(fileOf(validV1));
    vi.spyOn(db.workoutSets, 'bulkAdd').mockRejectedValue(
      new DOMException('용량 부족', 'QuotaExceededError'),
    );

    const error = await importError(() => applyImport(db, backup));

    expect(error.code).toBe('QUOTA_EXCEEDED');
    expect(importErrorMessage(error)).toBe('저장 공간이 부족해 가져오지 못했어요.');
    expect(await snapshot(db)).toEqual(before);
  });

  it('isQuotaExceeded는 Dexie가 감싼 inner·failures 안의 오류도 찾는다', () => {
    const quota = { name: 'QuotaExceededError' };
    expect(isQuotaExceeded(quota)).toBe(true);
    expect(isQuotaExceeded({ name: 'AbortError', inner: quota })).toBe(true);
    expect(isQuotaExceeded({ name: 'BulkError', failures: { 3: quota } })).toBe(true);
    expect(isQuotaExceeded(new Error('x'))).toBe(false);
  });
});

describe('applyImport — 병합 (T9 6.2절, F-IO-05)', () => {
  const NOW = '2026-12-09T00:00:00.000Z';
  const clock = fixedClock(NOW);
  const ROUTINE_ID = validV1.data.routines[0]!.id;
  const PLAN = validV1.data.weeklyPlans[0]!;

  type BackupFile = typeof validV1;

  /** 파일을 고친 뒤 counts를 맞춰 검증까지 통과시킨다 */
  async function backupOf(edit: (file: BackupFile) => void = () => {}) {
    const file = structuredClone(validV1);
    edit(file);
    for (const name of BACKUP_TABLE_NAMES) file.counts[name] = file.data[name].length;
    return prepareImport(fileOf(file));
  }

  const merge = async (edit?: (file: BackupFile) => void) =>
    applyImport(db, await backupOf(edit), 'merge', { clock });

  it('빈 기기에 병합하면 파일 레코드를 모두 추가하고 추가 건수를 돌려준다', async () => {
    await ensureSeed(db);

    const result = await merge();

    // 기본 운동(벤치프레스)은 기기에 이미 있어 추가로 세지 않는다
    const fileRecords = BACKUP_TABLE_NAMES.reduce(
      (sum, name) => sum + validV1.data[name].length,
      0,
    );
    expect(result).toEqual({ mode: 'merge', added: fileRecords - 1, updated: 0 });
    expect(await db.routines.toArray()).toEqual(validV1.data.routines);
  });

  it('AC-IO05-1: 같은 id 루틴은 updatedAt이 늦은 파일 쪽이 남고 갱신 1건', async () => {
    await applyImport(db, await backupOf(), 'overwrite');
    await db.routines.update(ROUTINE_ID, {
      name: '기기 이름',
      updatedAt: '2026-09-20T00:00:00.000Z',
    });

    const result = await merge((file) => {
      Object.assign(file.data.routines[0]!, {
        name: '파일 이름',
        updatedAt: '2026-09-22T00:00:00.000Z',
      });
    });

    expect(result).toEqual({ mode: 'merge', added: 0, updated: 1 });
    expect(await db.routines.get(ROUTINE_ID)).toMatchObject({
      name: '파일 이름',
      updatedAt: '2026-09-22T00:00:00.000Z',
    });
  });

  it('같은 id인데 기기 updatedAt이 늦으면 기기 쪽이 남는다', async () => {
    await applyImport(db, await backupOf(), 'overwrite');
    await db.routines.update(ROUTINE_ID, {
      name: '기기 이름',
      updatedAt: '2026-09-30T00:00:00.000Z',
    });

    const result = await merge((file) => {
      Object.assign(file.data.routines[0]!, {
        name: '파일 이름',
        updatedAt: '2026-09-22T00:00:00.000Z',
      });
    });

    expect(result).toMatchObject({ added: 0, updated: 0 });
    expect(await db.routines.get(ROUTINE_ID)).toMatchObject({ name: '기기 이름' });
  });

  it('같은 measuredOn의 측정 기록 두 개를 병합하면 살아 있는 레코드가 1건이다', async () => {
    await seedDevice(db); // 2026-07-01 체성분(7/1 수정)
    const measuredOn = '2026-07-01';

    await merge((file) => {
      Object.assign(file.data.bodyMeasurements[0]!, {
        measuredOn,
        createdAt: '2026-08-01T00:00:00.000Z',
        updatedAt: '2026-08-01T00:00:00.000Z',
      });
    });

    const alive = (
      await db.bodyMeasurements.where('measuredOn').equals(measuredOn).toArray()
    ).filter((m) => m.deletedAt === null);
    expect(alive.map((m) => m.id)).toEqual([validV1.data.bodyMeasurements[0]!.id]);
  });

  it('AC-IO05-3: 서로 다른 id의 월요일 WeeklyPlan이 있으면 updatedAt이 늦은 1개만 살아 있다', async () => {
    await seedDevice(db);
    const devicePlan = {
      ...PLAN,
      dayOfWeek: 1 as const,
      id: '01990000-1111-7000-8000-000000000003',
      routineId: '01990000-1111-7000-8000-000000000001',
      updatedAt: '2026-09-25T00:00:00.000Z',
    };
    await db.weeklyPlans.add(devicePlan);

    await merge();

    const mondays = (await db.weeklyPlans.where('dayOfWeek').equals(1).toArray()).filter(
      (p) => p.deletedAt === null,
    );
    expect(mondays).toEqual([devicePlan]);
    expect(await db.weeklyPlans.get(PLAN.id)).toMatchObject({ deletedAt: NOW, updatedAt: NOW });
  });

  it('AC-IO05-6: 삭제된 루틴을 가리키는 운동 항목·WeeklyPlan은 병합 뒤 soft delete되고 다시 병합해도 0건', async () => {
    await applyImport(db, await backupOf(), 'overwrite');
    await db.routines.update(ROUTINE_ID, { updatedAt: '2026-09-20T00:00:00.000Z' });
    await db.routineExercises.toCollection().modify({ updatedAt: '2026-09-25T00:00:00.000Z' });
    await db.weeklyPlans.update(PLAN.id, { updatedAt: '2026-09-25T00:00:00.000Z' });
    const deletedAt = '2026-09-22T00:00:00.000Z';
    const deleteRoutine = (file: BackupFile) => {
      Object.assign(file.data.routines[0]!, { deletedAt, updatedAt: deletedAt });
    };

    const first = await merge(deleteRoutine);

    expect(await db.routines.get(ROUTINE_ID)).toMatchObject({ deletedAt });
    const items = await db.routineExercises.where('routineId').equals(ROUTINE_ID).toArray();
    expect(items).toHaveLength(2);
    for (const e of items) expect(e).toMatchObject({ deletedAt, updatedAt: NOW });
    expect(await db.weeklyPlans.get(PLAN.id)).toMatchObject({ deletedAt, updatedAt: NOW });
    expect(first).toEqual({ mode: 'merge', added: 0, updated: 4 });

    const second = await merge(deleteRoutine);
    expect(second).toEqual({ mode: 'merge', added: 0, updated: 0 });
  });

  it('AC-IO05-5: 같은 파일로 한 번 더 병합하면 추가 0건, 갱신 0건', async () => {
    await seedDevice(db);
    await merge();
    const afterFirst = await snapshot(db);

    const result = await merge();

    expect(result).toEqual({ mode: 'merge', added: 0, updated: 0 });
    expect(await snapshot(db)).toEqual(afterFirst);
  });

  it('AC-IO05-4: 기기에 진행 중 세션이 있으면 SESSION_IN_PROGRESS이고 DB는 바뀌지 않는다', async () => {
    await seedDevice(db);
    await db.workoutSessions.add({
      id: '01990000-1111-7000-8000-000000000009',
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
      routineId: null,
      status: 'IN_PROGRESS',
      startedAt: NOW,
      endedAt: null,
      note: '',
      restTimerEndsAt: null,
    });
    const before = await snapshot(db);

    const error = await importError(() => merge());

    expect(error.code).toBe('SESSION_IN_PROGRESS');
    expect(await snapshot(db)).toEqual(before);
  });

  it('AC-IO05-7: 50자 이름이 겹치면 기기 운동은 앞 46자 + " (2)"가 되고 파일 운동은 그대로 남는다', async () => {
    await ensureSeed(db);
    const name = '가'.repeat(50);
    const deviceExercise = {
      ...validV1.data.exercises[1]!,
      id: '01990000-1111-7000-8000-000000000004',
      name,
      updatedAt: '2026-09-20T00:00:00.000Z',
    } as Exercise;
    await db.exercises.add(deviceExercise);

    await merge((file) => {
      Object.assign(file.data.exercises[1]!, { name, updatedAt: '2026-09-22T00:00:00.000Z' });
    });

    expect(await db.exercises.get(deviceExercise.id)).toMatchObject({
      name: `${'가'.repeat(46)} (2)`,
      updatedAt: NOW,
    });
    expect(await db.exercises.get(validV1.data.exercises[1]!.id)).toMatchObject({ name });
  });

  it('병합 도중 예외가 나면 롤백되어 기존 데이터가 그대로이고 WRITE_FAILED', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await seedDevice(db);
    const before = await snapshot(db);
    const backup = await backupOf();
    // 앞 테이블(exercises·routines)을 쓴 뒤 세 번째 테이블에서 실패한다
    vi.spyOn(db.routineExercises, 'bulkPut').mockRejectedValue(new Error('쓰기 실패'));

    const error = await importError(() => applyImport(db, backup, 'merge', { clock }));

    expect(error.code).toBe('WRITE_FAILED');
    expect(await snapshot(db)).toEqual(before);
  });

  it('병합 중 QuotaExceededError면 롤백하고 QUOTA_EXCEEDED', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await seedDevice(db);
    const before = await snapshot(db);
    const backup = await backupOf();
    vi.spyOn(db.workoutSets, 'bulkPut').mockRejectedValue(
      new DOMException('용량 부족', 'QuotaExceededError'),
    );

    const error = await importError(() => applyImport(db, backup, 'merge', { clock }));

    expect(error.code).toBe('QUOTA_EXCEEDED');
    expect(await snapshot(db)).toEqual(before);
  });
});
