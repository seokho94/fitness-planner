import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SETTINGS_ID } from '../../domain/constants';
import { SettingsValidationError } from '../../domain/errors';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import type { FitnessDb } from './db';
import { DexieSettingsRepository } from './settingsRepository';

const LATER = '2026-10-07T09:05:00.000Z';

describe('DexieSettingsRepository (T1 2.8절)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let repo: DexieSettingsRepository;

  beforeEach(() => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    repo = new DexieSettingsRepository(db, { clock });
  });

  afterEach(() => {
    env.close();
  });

  describe('ensure()', () => {
    it('없으면 기본값으로 만든다', async () => {
      const settings = await repo.ensure();

      expect(settings).toEqual({
        id: SETTINGS_ID,
        createdAt: TEST_NOW,
        updatedAt: TEST_NOW,
        deletedAt: null,
        defaultRestSec: 90,
        weightUnit: 'KG',
        weekStartsOn: 1,
      });
    });

    it('두 번 불러도 Settings는 1건이고 기본값을 갖는다', async () => {
      const first = await repo.ensure();
      clock.set(LATER);
      const second = await repo.ensure();

      expect(second).toEqual(first);
      expect(await db.settings.count()).toBe(1);
      expect(await db.settings.get(SETTINGS_ID)).toMatchObject({
        defaultRestSec: 90,
        weightUnit: 'KG',
        weekStartsOn: 1,
      });
    });

    it('이미 있으면 바꾼 값을 그대로 돌려준다', async () => {
      await repo.ensure();
      await repo.update({ defaultRestSec: 120 });

      expect((await repo.ensure()).defaultRestSec).toBe(120);
      expect(await db.settings.count()).toBe(1);
    });

    it('두 연결이 동시에 불러도 1건만 만든다 (LC 5.5절 첫 실행 경합)', async () => {
      const other = new DexieSettingsRepository(env.open(), { clock });

      const [a, b] = await Promise.all([repo.ensure(), other.ensure()]);

      expect(a).toEqual(b);
      expect(await db.settings.count()).toBe(1);
    });
  });

  describe('get()', () => {
    it('없으면 undefined, ensure() 뒤에는 Settings를 돌려준다', async () => {
      expect(await repo.get()).toBeUndefined();

      const settings = await repo.ensure();

      expect(await repo.get()).toEqual(settings);
    });
  });

  describe('update()', () => {
    it('defaultRestSec를 바꾸고 updatedAt을 갱신한다', async () => {
      await repo.ensure();
      clock.set(LATER);

      const updated = await repo.update({ defaultRestSec: 120 });

      expect(updated).toMatchObject({
        id: SETTINGS_ID,
        defaultRestSec: 120,
        createdAt: TEST_NOW,
        updatedAt: LATER,
        deletedAt: null,
      });
      expect(await repo.get()).toEqual(updated);
    });

    it('경계값 10과 600은 받는다', async () => {
      expect((await repo.update({ defaultRestSec: 10 })).defaultRestSec).toBe(10);
      expect((await repo.update({ defaultRestSec: 600 })).defaultRestSec).toBe(600);
    });

    it.each([9, 601, 0, -1, 90.5, Number.NaN])(
      'defaultRestSec=%s는 거부하고 저장 값을 바꾸지 않는다',
      async (defaultRestSec) => {
        const before = await repo.ensure();

        await expect(repo.update({ defaultRestSec })).rejects.toBeInstanceOf(
          SettingsValidationError,
        );
        expect(await repo.get()).toEqual(before);
      },
    );

    it('Settings가 없으면 기본값으로 만든 뒤 바꾼다', async () => {
      const updated = await repo.update({ defaultRestSec: 60 });

      expect(updated.defaultRestSec).toBe(60);
      expect(await db.settings.count()).toBe(1);
    });
  });
});
