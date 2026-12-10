import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSIONS, type DbLifecycleHandlers, type FitnessDb } from '@/data/dexie/db';
import { DexieSettingsRepository } from '@/data/dexie/settingsRepository';
import { SETTINGS_ID } from '@/domain/constants';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import { createFakePlatform, type FakePlatform } from '@/platform/fake';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import {
  bootstrap,
  INIT_TIMEOUT_MS,
  OPEN_TIMEOUT_MS,
  toFatalReason,
  type BootDb,
  type BootDeps,
  type BootEvent,
} from './bootstrap';

function recorder() {
  const events: BootEvent[] = [];
  return {
    events,
    emit: (event: BootEvent) => {
      events.push(event);
    },
    types: () => events.map((e) => e.type),
  };
}

const quotaError = () => new DOMException('공간 없음', 'QuotaExceededError');

/** 열기 시점을 테스트가 정하는 DB 대역 */
function createStubDb() {
  const listeners = new Set<DbLifecycleHandlers>();
  let resolveOpen: () => void = () => {};
  let rejectOpen: (error: unknown) => void = () => {};
  const db = {
    open: vi.fn(
      () =>
        new Promise<void>((resolve, reject) => {
          resolveOpen = resolve;
          rejectOpen = reject;
        }),
    ),
    close: vi.fn(),
    isOpen: vi.fn(() => false),
    storedVersion: () => 1,
    declaredVersion: 1,
    subscribeLifecycle(handlers: DbLifecycleHandlers) {
      listeners.add(handlers);
      return () => {
        listeners.delete(handlers);
      };
    },
  } satisfies BootDb;
  const event = {} as IDBVersionChangeEvent;
  return {
    db,
    resolveOpen: () => resolveOpen(),
    rejectOpen: (error: unknown) => rejectOpen(error),
    fireBlocked: () => listeners.forEach((h) => h.onBlocked?.(event)),
    fireUpgradeStart: () => listeners.forEach((h) => h.onUpgradeStart?.()),
    fireVersionChange: () => listeners.forEach((h) => h.onVersionChange?.(event)),
  };
}

function stubDeps(db: BootDb, overrides: Partial<BootDeps> = {}): BootDeps {
  return {
    db,
    settings: { ensure: vi.fn().mockResolvedValue({}) },
    platform: createFakePlatform(),
    prefs: createMemoryPrefs(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('toFatalReason (LC 4.1절 Dexie 오류 → 화면)', () => {
  const named = (name: string, inner?: unknown) => Object.assign(new Error(name), { name, inner });

  it.each([
    ['MissingAPIError', named('MissingAPIError'), 'IDB_UNAVAILABLE'],
    [
      'OpenFailedError(SecurityError)',
      named('OpenFailedError', named('SecurityError')),
      'IDB_UNAVAILABLE',
    ],
    [
      'OpenFailedError(InvalidStateError)',
      named('OpenFailedError', named('InvalidStateError')),
      'IDB_UNAVAILABLE',
    ],
    ['VersionError', named('VersionError'), 'DB_TOO_NEW'],
    [
      'OpenFailedError(VersionError)',
      named('OpenFailedError', named('VersionError')),
      'DB_TOO_NEW',
    ],
    ['UpgradeError', named('UpgradeError'), 'UPGRADE_FAILED'],
    ['AbortError', named('AbortError'), 'UPGRADE_FAILED'],
    ['UpgradeError(QuotaExceededError)', named('UpgradeError', quotaError()), 'UPGRADE_QUOTA'],
    ['OpenFailedError', named('OpenFailedError'), 'OPEN_FAILED'],
    ['DatabaseClosedError', named('DatabaseClosedError'), 'OPEN_FAILED'],
    ['UnknownError', named('UnknownError'), 'OPEN_FAILED'],
  ])('%s → %s', (_label, error, reason) => {
    expect(toFatalReason(error)).toBe(reason);
  });

  it('업그레이드 함수가 시작된 뒤의 실패는 이름과 관계없이 업그레이드 실패다', () => {
    expect(toFatalReason(named('OpenFailedError'), { upgradeStarted: true })).toBe(
      'UPGRADE_FAILED',
    );
    expect(toFatalReason(named('OpenFailedError', quotaError()), { upgradeStarted: true })).toBe(
      'UPGRADE_QUOTA',
    );
  });
});

describe('bootstrap: 실제 DB (fake-indexeddb)', () => {
  let env: TestDbEnv;
  let platform: FakePlatform;

  beforeEach(() => {
    env = createTestDbEnv();
    platform = createFakePlatform();
  });

  afterEach(() => {
    env.close();
  });

  function realDeps(db: FitnessDb, overrides: Partial<BootDeps> = {}): BootDeps {
    return {
      db,
      settings: new DexieSettingsRepository(db),
      platform,
      prefs: createMemoryPrefs(),
      ...overrides,
    };
  }

  it('AC-LC-1: 1→2→3→4 순서로 실행하고 Settings 1건을 만든 뒤 ready, 보존 요청 1번', async () => {
    const db = env.open();
    const order: string[] = [];
    const settings = new DexieSettingsRepository(db);
    const ensure = settings.ensure.bind(settings);
    const onSettings = vi.fn();
    const lifecycle = { start: vi.fn(() => order.push('lifecycle')), markOutdated: vi.fn() };
    const { emit, types } = recorder();

    await bootstrap(
      emit,
      realDeps(db, {
        settings: {
          ensure: () => {
            order.push(`settings(open=${db.isOpen()})`);
            return ensure();
          },
        },
        ensureSeed: async () => {
          order.push('seed');
        },
        recoverInProgressSession: async () => {
          order.push('session');
        },
        lifecycle,
        onSettings,
      }),
    );

    expect(order).toEqual(['settings(open=true)', 'seed', 'session', 'lifecycle']);
    expect(types()).toEqual(['initializing', 'ready']);
    expect(await db.settings.count()).toBe(1);
    expect(onSettings).toHaveBeenCalledWith(expect.objectContaining({ id: SETTINGS_ID }));
    expect(platform.calls).toContain('init');
    await vi.waitFor(() => expect(platform.storage.persistRequests).toBe(1));
  });

  it('두 번 시작해도 Settings는 1건이다', async () => {
    const db = env.open();
    await bootstrap(() => {}, realDeps(db));
    await bootstrap(() => {}, realDeps(db));
    expect(await db.settings.count()).toBe(1);
  });

  it('AC-LC-3: 전역 indexedDB가 없으면 화면 A(IDB_UNAVAILABLE)이고 DB를 열지 않는다', async () => {
    const db = env.open();
    const open = vi.spyOn(db, 'open');
    vi.stubGlobal('indexedDB', undefined);
    const { emit, events } = recorder();

    await bootstrap(emit, realDeps(db));

    expect(events).toEqual([{ type: 'fatal', reason: 'IDB_UNAVAILABLE' }]);
    expect(open).not.toHaveBeenCalled();
  });

  it('AC-LC-5: 업그레이드 함수가 예외를 던지면 UPGRADE_FAILED, v1 데이터·버전은 그대로다', async () => {
    const v1 = env.open({ version: 1 });
    await new DexieSettingsRepository(v1).ensure();
    v1.close();

    const v2 = env.open({
      versions: [
        ...SCHEMA_VERSIONS,
        {
          version: 2,
          stores: { routines: 'id, name, updatedAt' },
          upgrade: () => {
            throw new Error('변환 실패');
          },
        },
      ],
      version: 2,
    });
    const { emit, types, events } = recorder();

    await bootstrap(emit, realDeps(v2));

    expect(types()).toEqual(['upgrading', 'fatal']);
    expect(events[1]).toEqual({ type: 'fatal', reason: 'UPGRADE_FAILED' });

    const again = env.open({ version: 1 });
    await again.open();
    expect(again.verno).toBe(1);
    expect(await again.settings.count()).toBe(1);
  });

  it('AC-LC-12: 저장된 DB 버전이 코드보다 높으면 DB_TOO_NEW', async () => {
    const v2 = env.open({
      versions: [...SCHEMA_VERSIONS, { version: 2, stores: { routines: 'id, name, updatedAt' } }],
      version: 2,
    });
    await v2.open();
    v2.close();

    const v1 = env.open({ version: 1 });
    const { emit, events } = recorder();
    await bootstrap(emit, realDeps(v1));

    expect(events).toEqual([{ type: 'fatal', reason: 'DB_TOO_NEW' }]);
  });

  it('LC 5.5절 versionchange: 열려 있던 탭은 outdated를 받고 연결을 닫으며, 새 탭은 업그레이드 후 ready', async () => {
    const oldDb = env.open({ version: 1 });
    const lifecycle = { start: vi.fn(), markOutdated: vi.fn() };
    const oldTab = recorder();
    await bootstrap(oldTab.emit, realDeps(oldDb, { lifecycle }));
    expect(oldTab.types()).toEqual(['initializing', 'ready']);

    const upgrade = vi.fn();
    const newDb = env.open({
      versions: [
        ...SCHEMA_VERSIONS,
        { version: 2, stores: { routines: 'id, name, updatedAt' }, upgrade },
      ],
      version: 2,
    });
    const newTab = recorder();
    await bootstrap(newTab.emit, realDeps(newDb));

    expect(oldTab.types()).toEqual(['initializing', 'ready', 'outdated']);
    expect(oldDb.isOpen()).toBe(false);
    expect(lifecycle.markOutdated).toHaveBeenCalledOnce();
    expect(newTab.types()).toEqual(['upgrading', 'initializing', 'ready']);
    expect(newDb.verno).toBe(2);
    expect(upgrade).toHaveBeenCalledOnce();
  });

  it('LC 5.5절 blocked: 이전 연결이 닫지 않으면 blocked, 닫으면 새로고침 없이 이어서 ready', async () => {
    const v1 = env.open({ version: 1 });
    await v1.open();
    v1.close();

    // versionchange를 처리하지 않는 이전 버전 탭(오래된 코드)
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = env.indexedDB.open(env.name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    const newDb = env.open({
      versions: [
        ...SCHEMA_VERSIONS,
        { version: 2, stores: { routines: 'id, name, updatedAt' }, upgrade: () => {} },
      ],
      version: 2,
    });
    const { emit, types } = recorder();
    const done = bootstrap(emit, realDeps(newDb));

    await vi.waitFor(() => expect(types()).toEqual(['blocked']));

    raw.close();
    await done;

    expect(types()).toEqual(['blocked', 'unblocked', 'upgrading', 'initializing', 'ready']);
    expect(newDb.verno).toBe(2);
  });
});

describe('bootstrap: 열기 시간 제한 (가짜 타이머)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('10초 안에 열리지 않으면 OPEN_TIMEOUT이고 열기를 끊는다', async () => {
    const stub = createStubDb();
    const { emit, events } = recorder();
    void bootstrap(emit, stubDeps(stub.db));

    await vi.advanceTimersByTimeAsync(OPEN_TIMEOUT_MS - 1);
    expect(events).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    expect(events).toEqual([{ type: 'fatal', reason: 'OPEN_TIMEOUT' }]);
    expect(stub.db.close).toHaveBeenCalled();

    // 늦게 열려도 무시한다
    stub.resolveOpen();
    await vi.advanceTimersByTimeAsync(0);
    expect(events).toHaveLength(1);
  });

  it('blocked·업그레이드 중에는 시간 제한을 두지 않는다', async () => {
    const stub = createStubDb();
    const { emit, types } = recorder();
    const done = bootstrap(emit, stubDeps(stub.db));

    stub.fireBlocked();
    await vi.advanceTimersByTimeAsync(OPEN_TIMEOUT_MS * 3);
    stub.fireUpgradeStart();
    await vi.advanceTimersByTimeAsync(OPEN_TIMEOUT_MS * 3);
    expect(types()).toEqual(['blocked', 'unblocked', 'upgrading']);

    stub.resolveOpen();
    await done;
    expect(types()).toEqual(['blocked', 'unblocked', 'upgrading', 'initializing', 'ready']);
  });

  it('열기 실패는 4.1절 표로 분류한다', async () => {
    const stub = createStubDb();
    const { emit, events } = recorder();
    const done = bootstrap(emit, stubDeps(stub.db));

    stub.rejectOpen(Object.assign(new Error('x'), { name: 'UnknownError' }));
    await done;
    expect(events).toEqual([{ type: 'fatal', reason: 'OPEN_FAILED' }]);
  });

  it('열렸어도 DB 버전이 선언보다 높으면 DB_TOO_NEW이고 연결을 닫는다', async () => {
    const stub = createStubDb();
    const db = { ...stub.db, storedVersion: () => 2 };
    const { emit, events } = recorder();
    const done = bootstrap(emit, stubDeps(db));

    stub.resolveOpen();
    await done;
    expect(events).toEqual([{ type: 'fatal', reason: 'DB_TOO_NEW' }]);
    expect(stub.db.close).toHaveBeenCalled();
  });

  it('2~4단계가 10초를 넘으면 기다리지 않고 ready', async () => {
    const stub = createStubDb();
    const { emit, types } = recorder();
    const done = bootstrap(
      emit,
      stubDeps(stub.db, { recoverInProgressSession: () => new Promise(() => {}) }),
    );
    stub.resolveOpen();

    await vi.advanceTimersByTimeAsync(INIT_TIMEOUT_MS - 1);
    expect(types()).toEqual(['initializing']);
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(types()).toEqual(['initializing', 'ready']);
  });
});

describe('bootstrap: 2~6단계 실패 (LC 2.3절)', () => {
  async function runWith(overrides: Partial<BootDeps>) {
    const stub = createStubDb();
    const { emit, events } = recorder();
    const done = bootstrap(emit, stubDeps(stub.db, overrides));
    stub.resolveOpen();
    await done;
    return events;
  }

  it('Settings 실패는 기본값으로 계속하고 다음 단계를 실행한다', async () => {
    const ensureSeed = vi.fn().mockResolvedValue(0);
    const recoverInProgressSession = vi.fn().mockResolvedValue(null);
    const events = await runWith({
      settings: { ensure: vi.fn().mockRejectedValue(new Error('tx 실패')) },
      ensureSeed,
      recoverInProgressSession,
    });

    expect(events.at(-1)).toEqual({ type: 'ready', warnings: ['SETTINGS_FALLBACK'] });
    expect(ensureSeed).toHaveBeenCalledOnce();
    expect(recoverInProgressSession).toHaveBeenCalledOnce();
  });

  it('2단계 QuotaExceededError는 STORAGE_FULL, 3단계도 공간 부족이면 한 번만 담는다', async () => {
    const events = await runWith({
      settings: { ensure: vi.fn().mockRejectedValue(quotaError()) },
      ensureSeed: vi.fn().mockRejectedValue(quotaError()),
    });

    const ready = events.at(-1);
    expect(ready?.type).toBe('ready');
    const warnings = ready?.type === 'ready' ? ready.warnings : [];
    expect(warnings.filter((w) => w === 'STORAGE_FULL')).toHaveLength(1);
    expect(warnings).toEqual(
      expect.arrayContaining(['STORAGE_FULL', 'SETTINGS_FALLBACK', 'SEED_FAILED']),
    );
  });

  it('시드·세션 복구·플랫폼 초기화가 실패해도 ready가 온다', async () => {
    const platform = createFakePlatform({ failOn: ['init'] });
    const events = await runWith({
      platform,
      ensureSeed: vi.fn().mockRejectedValue(new Error('시드 실패')),
      recoverInProgressSession: vi.fn().mockRejectedValue(new Error('조회 실패')),
      lifecycle: {
        start: () => {
          throw new Error('리스너 실패');
        },
        markOutdated: () => {},
      },
    });

    expect(events.at(-1)).toEqual({
      type: 'ready',
      warnings: ['SEED_FAILED', 'SESSION_LOOKUP_FAILED'],
    });
    expect(platform.calls).toContain('init');
  });

  it('보존 요청은 기다리지 않는다', async () => {
    const platform = createFakePlatform();
    platform.storage.requestPersist = () => new Promise(() => {});
    const events = await runWith({ platform });
    expect(events.at(-1)).toEqual({ type: 'ready', warnings: [] });
  });

  it('다시 부트하면 이전 부트의 versionchange 구독은 끊긴다', async () => {
    const stub = createStubDb();
    const first = recorder();
    const second = recorder();

    const done1 = bootstrap(first.emit, stubDeps(stub.db));
    stub.resolveOpen();
    await done1;
    const done2 = bootstrap(second.emit, stubDeps(stub.db));
    stub.resolveOpen();
    await done2;

    stub.fireVersionChange();
    expect(first.types()).not.toContain('outdated');
    expect(second.types()).toContain('outdated');
  });
});
