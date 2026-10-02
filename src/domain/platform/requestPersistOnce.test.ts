import { describe, expect, it, vi } from 'vitest';
import { createFakePlatform } from '@/platform/fake';
import { createMemoryPrefs } from './localPrefs';
import { PERSIST_REQUESTED_AT_KEY, requestPersistOnce } from './requestPersistOnce';

const NOW = new Date('2026-10-02T01:02:03.000Z');

describe('requestPersistOnce', () => {
  it('두 번 불러도 storage.requestPersist(navigator.storage.persist)는 1번만 호출된다', async () => {
    const fake = createFakePlatform({ persistence: 'not-persisted', persistResult: false });
    const prefs = createMemoryPrefs();

    await requestPersistOnce(fake, prefs, () => NOW);
    await requestPersistOnce(fake, prefs, () => NOW);

    expect(fake.storage.persistRequests).toBe(1);
    expect(prefs.get(PERSIST_REQUESTED_AT_KEY)).toBe(NOW.toISOString());
  });

  it('결과를 기다리지 않고 동시에 두 번 불러도 1번만 호출된다', async () => {
    const fake = createFakePlatform({ persistence: 'not-persisted' });
    const prefs = createMemoryPrefs();

    await Promise.all([requestPersistOnce(fake, prefs), requestPersistOnce(fake, prefs)]);

    expect(fake.storage.persistRequests).toBe(1);
  });

  it('이전 설치 실행에서 이미 기록이 있으면 호출하지 않는다', async () => {
    const fake = createFakePlatform({ persistence: 'not-persisted' });
    const prefs = createMemoryPrefs({ [PERSIST_REQUESTED_AT_KEY]: '2026-01-01T00:00:00.000Z' });

    await requestPersistOnce(fake, prefs);

    expect(fake.storage.persistRequests).toBe(0);
  });

  it.each(['persisted', 'unsupported'] as const)(
    '상태가 %s면 호출도 기록도 하지 않는다',
    async (persistence) => {
      const fake = createFakePlatform({ persistence });
      const prefs = createMemoryPrefs();

      await requestPersistOnce(fake, prefs);

      expect(fake.storage.persistRequests).toBe(0);
      expect(prefs.get(PERSIST_REQUESTED_AT_KEY)).toBeNull();
    },
  );

  it('포트가 실패해도 reject하지 않는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = createFakePlatform({ failOn: ['storage.requestPersist'] });

    await expect(requestPersistOnce(fake, createMemoryPrefs())).resolves.toBeUndefined();
    vi.restoreAllMocks();
  });
});
