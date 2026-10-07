import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import { SCHEMA_V1, SCHEMA_VERSION, SCHEMA_VERSIONS, TABLE_NAMES, type FitnessDb } from './db';

interface IndexInfo {
  keyPath: string | string[];
  multiEntry: boolean;
}

function toArray(list: DOMStringList): string[] {
  const names: string[] = [];
  for (let i = 0; i < list.length; i++) names.push(list.item(i)!);
  return names.sort();
}

/** 실제 IndexedDB에 만들어진 테이블·인덱스를 읽는다. */
function readBackendSchema(db: FitnessDb) {
  const idb = db.backendDB();
  const storeNames = toArray(idb.objectStoreNames);
  const tx = idb.transaction(storeNames, 'readonly');
  const stores: Record<string, { keyPath: unknown; indexes: Record<string, IndexInfo> }> = {};
  for (const storeName of storeNames) {
    const store = tx.objectStore(storeName);
    const indexes: Record<string, IndexInfo> = {};
    for (const indexName of toArray(store.indexNames)) {
      const index = store.index(indexName);
      indexes[indexName] = {
        keyPath: Array.isArray(index.keyPath) ? [...index.keyPath] : index.keyPath,
        multiEntry: index.multiEntry,
      };
    }
    stores[storeName] = { keyPath: store.keyPath, indexes };
  }
  return { storeNames, stores };
}

const single = (keyPath: string): IndexInfo => ({ keyPath, multiEntry: false });

describe('Dexie 스키마 v1 (T1 3.1절)', () => {
  let env: TestDbEnv;

  afterEach(() => {
    env.close();
  });

  it('DB가 열리고 버전은 SCHEMA_VERSION이다', async () => {
    env = createTestDbEnv();
    const db = env.open();

    await db.open();

    expect(SCHEMA_VERSION).toBe(1);
    expect(db.isOpen()).toBe(true);
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(db.name).toBe(env.name);
  });

  it('테이블 8개가 만들어지고 PK는 모두 id다', async () => {
    env = createTestDbEnv();
    const db = env.open();
    await db.open();

    const { storeNames, stores } = readBackendSchema(db);

    expect(TABLE_NAMES).toHaveLength(8);
    expect(storeNames).toEqual([...TABLE_NAMES].sort());
    for (const name of storeNames) {
      expect(stores[name]!.keyPath).toBe('id');
    }
  });

  it('T1 3.1절 인덱스가 만들어진다', async () => {
    env = createTestDbEnv();
    const db = env.open();
    await db.open();

    const { stores } = readBackendSchema(db);
    const indexesOf = (name: string) => stores[name]!.indexes;

    expect(indexesOf('exercises')).toEqual({
      name: single('name'),
      primaryMuscle: single('primaryMuscle'),
      equipment: single('equipment'),
      secondaryMuscles: { keyPath: 'secondaryMuscles', multiEntry: true },
      updatedAt: single('updatedAt'),
    });
    expect(indexesOf('routines')).toEqual({ updatedAt: single('updatedAt') });
    expect(indexesOf('routineExercises')).toEqual({
      routineId: single('routineId'),
      exerciseId: single('exerciseId'),
      updatedAt: single('updatedAt'),
    });
    expect(indexesOf('weeklyPlans')).toEqual({
      dayOfWeek: single('dayOfWeek'),
      routineId: single('routineId'),
      updatedAt: single('updatedAt'),
    });
    expect(indexesOf('workoutSessions')).toEqual({
      status: single('status'),
      startedAt: single('startedAt'),
      routineId: single('routineId'),
      updatedAt: single('updatedAt'),
    });
    expect(indexesOf('workoutSets')).toEqual({
      sessionId: single('sessionId'),
      exerciseId: single('exerciseId'),
      '[exerciseId+completedAt]': { keyPath: ['exerciseId', 'completedAt'], multiEntry: false },
      updatedAt: single('updatedAt'),
    });
    expect(indexesOf('bodyMeasurements')).toEqual({
      measuredOn: single('measuredOn'),
      updatedAt: single('updatedAt'),
    });
    expect(indexesOf('settings')).toEqual({});
  });

  it('SCHEMA_VERSIONS의 v1 선언은 SCHEMA_V1이다', () => {
    expect(SCHEMA_VERSIONS.map((v) => v.version)).toEqual([1]);
    expect(SCHEMA_VERSIONS[0]!.stores).toBe(SCHEMA_V1);
  });
});

describe('DB 이름·버전 주입 (LC 5.5절)', () => {
  let env: TestDbEnv;

  afterEach(() => {
    env.close();
  });

  it('같은 이름의 DB를 새 버전 선언으로 다시 열면 업그레이드되고 데이터는 남는다', async () => {
    env = createTestDbEnv();
    const v1 = env.open({ version: 1 });
    await v1.routines.add({
      id: '0192a000-0000-7000-8000-000000000001',
      createdAt: '2026-10-07T09:00:00.000Z',
      updatedAt: '2026-10-07T09:00:00.000Z',
      deletedAt: null,
      name: '상체',
      note: '',
    });
    v1.close();

    const upgrade = vi.fn();
    const v2 = env.open({
      versions: [
        ...SCHEMA_VERSIONS,
        { version: 2, stores: { routines: 'id, name, updatedAt' }, upgrade },
      ],
      version: 2,
    });
    await v2.open();

    expect(v2.verno).toBe(2);
    expect(upgrade).toHaveBeenCalledOnce();
    expect(await v2.routines.where('name').equals('상체').count()).toBe(1);
  });

  it('선언이 없는 버전을 주면 만들 수 없다', () => {
    env = createTestDbEnv();
    expect(() => env.open({ version: 0 })).toThrow();
  });
});

describe('수명주기 핸들러 (LC 5.4절)', () => {
  let env: TestDbEnv;

  afterEach(() => {
    env.close();
  });

  it('다른 연결이 새 버전으로 열면 versionchange 핸들러가 연결을 닫고 불린다', async () => {
    env = createTestDbEnv();
    const onVersionChange = vi.fn();
    const oldDb = env.open({ handlers: { onVersionChange } });
    await oldDb.open();

    const newDb = env.open({
      versions: [...SCHEMA_VERSIONS, { version: 2, stores: { routines: 'id, name, updatedAt' } }],
      version: 2,
    });
    await newDb.open();

    expect(onVersionChange).toHaveBeenCalledOnce();
    expect(oldDb.isOpen()).toBe(false);
    expect(newDb.verno).toBe(2);
  });
});
