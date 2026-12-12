import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BodyMeasurementNotFoundError,
  BodyMeasurementValidationError,
  DuplicateMeasuredOnError,
} from '../../domain/errors';
import type { BodyMeasurementInput } from '../../domain/schemas';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import { DexieBodyMeasurementRepository } from './bodyMeasurementRepository';
import type { FitnessDb } from './db';

// TEST_NOW(2026-10-07T09:00Z)는 Asia/Seoul 기준 2026-10-07이다.
const LATER = '2026-10-07T09:05:00.000Z';

function input(overrides: Partial<BodyMeasurementInput> = {}): BodyMeasurementInput {
  return {
    measuredOn: '2026-10-01',
    weightKg: 72.8,
    bodyFatPercent: 18.9,
    skeletalMuscleKg: 33.0,
    note: '',
    ...overrides,
  };
}

describe('DexieBodyMeasurementRepository (T1 2.7절, T8 2~3장)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let repo: DexieBodyMeasurementRepository;

  beforeEach(() => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    repo = new DexieBodyMeasurementRepository(db, { clock });
  });

  afterEach(() => {
    env.close();
  });

  async function alive(measuredOn: string) {
    const rows = await db.bodyMeasurements.where('measuredOn').equals(measuredOn).toArray();
    return rows.filter((m) => m.deletedAt === null);
  }

  describe('save() 새 측정', () => {
    it('공통 필드를 채워 만든다 (AC-BM-01-1)', async () => {
      const saved = await repo.save(
        input({ weightKg: 72.4, bodyFatPercent: null, skeletalMuscleKg: null, note: '  공복 ' }),
      );

      expect(saved).toMatchObject({
        measuredOn: '2026-10-01',
        weightKg: 72.4,
        bodyFatPercent: null,
        skeletalMuscleKg: null,
        note: '공복',
        createdAt: TEST_NOW,
        updatedAt: TEST_NOW,
        deletedAt: null,
      });
      expect(await db.bodyMeasurements.get(saved.id)).toEqual(saved);
    });

    it('체지방량은 저장하지 않는다 (T8 4.2절, AC-BM-02-1)', async () => {
      const withFatMass = { ...input(), bodyFatMassKg: 13.8 } as BodyMeasurementInput;

      const saved = await repo.save(withFatMass);

      expect(await db.bodyMeasurements.get(saved.id)).not.toHaveProperty('bodyFatMassKg');
      expect(Object.keys(saved).sort()).toEqual(
        [
          'bodyFatPercent',
          'createdAt',
          'deletedAt',
          'id',
          'measuredOn',
          'note',
          'skeletalMuscleKg',
          'updatedAt',
          'weightKg',
        ].sort(),
      );
    });

    it('같은 measuredOn으로 두 번 저장하면 DuplicateMeasuredOnError가 난다', async () => {
      await repo.save(input());

      await expect(repo.save(input({ weightKg: 72.4 }))).rejects.toBeInstanceOf(DuplicateMeasuredOnError);
      expect(await alive('2026-10-01')).toHaveLength(1);
    });

    it('overwrite로 저장하면 기존 레코드를 바꾸고 살아 있는 레코드는 1건이다 (AC-BM-01-7)', async () => {
      const first = await repo.save(input());
      clock.set(LATER);

      const saved = await repo.save(input({ weightKg: 72.4, bodyFatPercent: 18.5, skeletalMuscleKg: null }), {
        overwrite: true,
      });

      expect(saved).toMatchObject({
        id: first.id,
        createdAt: TEST_NOW,
        updatedAt: LATER,
        weightKg: 72.4,
        bodyFatPercent: 18.5,
        skeletalMuscleKg: null,
      });
      const rows = await alive('2026-10-01');
      expect(rows).toEqual([saved]);
      expect(await db.bodyMeasurements.count()).toBe(1);
    });

    it('overwrite인데 같은 날짜 기록이 없으면 새로 만든다', async () => {
      const saved = await repo.save(input(), { overwrite: true });

      expect(await alive('2026-10-01')).toEqual([saved]);
    });

    it('삭제된 기록과 같은 날짜는 중복으로 보지 않는다 (AC-BM-04-6)', async () => {
      const deleted = await repo.save(input());
      await repo.remove(deleted.id);

      const saved = await repo.save(input({ weightKg: 72.4 }));

      expect(saved.id).not.toBe(deleted.id);
      expect(await alive('2026-10-01')).toEqual([saved]);
    });

    it.each([
      ['미래 날짜(V-2, AC-BM-01-5)', { measuredOn: '2026-10-08' }, 'V-2'],
      ['2000-01-01 이전(V-3)', { measuredOn: '1999-12-31' }, 'V-3'],
      ['체중 범위(V-6)', { weightKg: 19.9 }, 'V-6'],
      ['체지방량 + 골격근량 > 체중(V-10)', { weightKg: 70, bodyFatPercent: 30, skeletalMuscleKg: 50 }, 'V-10'],
      ['체중 소수 셋째 자리(V-11a)', { weightKg: 72.355 }, 'V-11a'],
      ['체지방률 소수 둘째 자리(V-11b)', { bodyFatPercent: 15.25 }, 'V-11b'],
    ] as const)('%s는 BodyMeasurementValidationError로 거부한다', async (_, overrides, rule) => {
      const error = await repo.save(input(overrides)).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BodyMeasurementValidationError);
      expect((error as BodyMeasurementValidationError).issues.map((i) => i.rule)).toEqual([rule]);
      expect(await db.bodyMeasurements.count()).toBe(0);
    });

    it('오늘 날짜는 받는다', async () => {
      await expect(repo.save(input({ measuredOn: '2026-10-07' }))).resolves.toMatchObject({
        measuredOn: '2026-10-07',
      });
    });
  });

  describe('save() 수정', () => {
    it('id·createdAt을 유지하고 값과 updatedAt을 바꾼다 (AC-BM-04-1)', async () => {
      const b = await repo.save(input({ measuredOn: '2026-09-29' }));
      clock.set(LATER);

      const saved = await repo.save(input({ measuredOn: '2026-09-29', weightKg: 72.6 }), { id: b.id });

      expect(saved).toMatchObject({ id: b.id, createdAt: TEST_NOW, updatedAt: LATER, weightKg: 72.6 });
      expect(await db.bodyMeasurements.count()).toBe(1);
    });

    it('다른 기록이 있는 날짜로 바꾸면 overwrite여도 DuplicateMeasuredOnError (AC-BM-04-2)', async () => {
      const b = await repo.save(input({ measuredOn: '2026-09-29' }));
      await repo.save(input({ measuredOn: '2026-10-01' }));

      await expect(repo.save(input({ measuredOn: '2026-10-01' }), { id: b.id })).rejects.toBeInstanceOf(
        DuplicateMeasuredOnError,
      );
      await expect(
        repo.save(input({ measuredOn: '2026-10-01' }), { id: b.id, overwrite: true }),
      ).rejects.toBeInstanceOf(DuplicateMeasuredOnError);

      const moved = await repo.save(input({ measuredOn: '2026-09-30' }), { id: b.id });
      expect(moved.measuredOn).toBe('2026-09-30');
    });

    it('없거나 삭제된 레코드는 BodyMeasurementNotFoundError', async () => {
      const m = await repo.save(input());
      await repo.remove(m.id);

      await expect(repo.save(input(), { id: m.id })).rejects.toBeInstanceOf(BodyMeasurementNotFoundError);
      await expect(
        repo.save(input(), { id: '0192a000-0000-7000-8000-0000000000ff' }),
      ).rejects.toBeInstanceOf(BodyMeasurementNotFoundError);
    });
  });

  describe('remove()', () => {
    it('soft delete하고 조회에서 뺀다 (AC-BM-04-5)', async () => {
      const m = await repo.save(input());
      clock.set(LATER);

      const removed = await repo.remove(m.id);

      expect(removed).toMatchObject({ id: m.id, deletedAt: LATER, updatedAt: LATER });
      expect(await db.bodyMeasurements.get(m.id)).toEqual(removed);
      expect(await repo.getById(m.id)).toBeUndefined();
      expect(await repo.getById(m.id, { includeDeleted: true })).toEqual(removed);
      expect(await repo.getByDate('2026-10-01')).toBeUndefined();
      expect(await repo.list()).toEqual([]);
    });

    it('없는 id면 undefined', async () => {
      expect(await repo.remove('0192a000-0000-7000-8000-0000000000ff')).toBeUndefined();
    });
  });

  describe('restore()', () => {
    it('deletedAt을 비우고 updatedAt을 갱신한다 (AC-BM-04-5)', async () => {
      const m = await repo.save(input());
      await repo.remove(m.id);
      clock.set('2026-10-07T09:10:00.000Z');

      const restored = await repo.restore(m.id);

      expect(restored).toMatchObject({ id: m.id, deletedAt: null, updatedAt: '2026-10-07T09:10:00.000Z' });
      expect(await repo.getByDate('2026-10-01')).toEqual(restored);
    });

    it('그 사이 같은 날짜에 새 기록이 생겼으면 되살리지 않는다 (AC-BM-04-6)', async () => {
      const a = await repo.save(input());
      await repo.remove(a.id);
      const c = await repo.save(input({ weightKg: 72.0 }));

      await expect(repo.restore(a.id)).rejects.toBeInstanceOf(DuplicateMeasuredOnError);
      expect((await alive('2026-10-01')).map((m) => m.id)).toEqual([c.id]);
    });

    it('살아 있으면 그대로, 없으면 BodyMeasurementNotFoundError', async () => {
      const m = await repo.save(input());
      expect(await repo.restore(m.id)).toEqual(m);
      await expect(repo.restore('0192a000-0000-7000-8000-0000000000ff')).rejects.toBeInstanceOf(
        BodyMeasurementNotFoundError,
      );
    });
  });

  describe('조회', () => {
    it('getByDate()는 그 날짜의 살아 있는 기록을 돌려준다', async () => {
      const deleted = await repo.save(input());
      await repo.remove(deleted.id);
      const current = await repo.save(input({ weightKg: 72.4 }));

      expect(await repo.getByDate('2026-10-01')).toEqual(current);
      expect(await repo.getByDate('2026-09-30')).toBeUndefined();
    });

    it('getLatest()는 삭제되지 않은 가장 최근 measuredOn 기록을 돌려준다', async () => {
      expect(await repo.getLatest()).toBeUndefined();

      const sep29 = await repo.save(input({ measuredOn: '2026-09-29', weightKg: 72.8 }));
      const oct01 = await repo.save(input({ measuredOn: '2026-10-01', weightKg: 72.4 }));
      // 저장 순서가 아니라 measuredOn 기준이다
      clock.set(LATER);
      await repo.save(input({ measuredOn: '2026-09-01', weightKg: 74.0 }));
      const oct05 = await repo.save(input({ measuredOn: '2026-10-05', weightKg: 72.0 }));

      expect(await repo.getLatest()).toEqual(oct05);

      await repo.remove(oct05.id);
      expect(await repo.getLatest()).toEqual(oct01);

      await repo.remove(oct01.id);
      expect(await repo.getLatest()).toEqual(sep29);
    });

    it('list()는 범위 안의 살아 있는 기록을 measuredOn 오름차순으로 돌려준다 (AC-BM-03-1)', async () => {
      const jun30 = await repo.save(input({ measuredOn: '2026-06-30' }));
      const oct01 = await repo.save(input({ measuredOn: '2026-10-01' }));
      const jul01 = await repo.save(input({ measuredOn: '2026-07-01' }));
      const sep01 = await repo.save(input({ measuredOn: '2026-09-01' }));
      const deleted = await repo.save(input({ measuredOn: '2026-08-01' }));
      await repo.remove(deleted.id);

      expect(await repo.list({ from: '2026-07-01', to: '2026-10-01' })).toEqual([jul01, sep01, oct01]);
      expect(await repo.list({ from: '2026-09-01', to: '2026-10-01' })).toEqual([sep01, oct01]);
      expect(await repo.list({ to: '2026-07-01' })).toEqual([jun30, jul01]);
      expect(await repo.list()).toEqual([jun30, jul01, sep01, oct01]);
    });
  });
});
