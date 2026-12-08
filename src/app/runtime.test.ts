import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import { createFakePlatform } from '@/platform/fake';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import type { BootEvent } from './bootstrap';
import { createAppRuntime } from './runtime';

describe('createAppRuntime', () => {
  // 테스트마다 새 DB를 써서 앞 테스트의 시드가 남지 않게 한다
  let env: TestDbEnv;

  beforeEach(() => {
    env = createTestDbEnv();
  });

  afterEach(() => {
    env.close();
    vi.restoreAllMocks();
  });

  it('AC-LC-8: 부트 직후 DB에 기본 운동 141건이 있다', async () => {
    const db = env.open();
    const runtime = createAppRuntime(createFakePlatform(), { db, prefs: createMemoryPrefs() });
    const events: BootEvent[] = [];

    await runtime.boot((event) => events.push(event));

    expect(events.at(-1)).toEqual({ type: 'ready', warnings: [] });
    expect(await db.exercises.count()).toBe(141);
  });

  it('시드가 실패하면 SEED_FAILED 경고만 남기고 ready로 끝난다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = env.open();
    const runtime = createAppRuntime(createFakePlatform(), {
      db,
      prefs: createMemoryPrefs(),
      ensureSeed: () => Promise.reject(new Error('시드 실패')),
    });
    const events: BootEvent[] = [];

    await runtime.boot((event) => events.push(event));

    expect(events.at(-1)).toEqual({ type: 'ready', warnings: ['SEED_FAILED'] });
    expect(await db.exercises.count()).toBe(0);
  });
});
