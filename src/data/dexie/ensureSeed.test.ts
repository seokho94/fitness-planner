import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import { EXERCISE_SEED, seedExercises } from '../seed/exerciseSeed';
import type { FitnessDb } from './db';
import { ensureSeed } from './ensureSeed';

const TREADMILL_RUN_ID = '0192a000-0000-7000-8000-000000000128';

describe('ensureSeed (T3 3.3절, LC 2.2절 3단계)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;

  beforeEach(() => {
    env = createTestDbEnv();
    db = env.open();
  });

  afterEach(() => {
    env.close();
  });

  it('AC-EX01-01: 빈 DB에 기본 운동 141건을 고정 id·isCustom=false로 넣는다', async () => {
    expect(await ensureSeed(db)).toBe(141);

    const stored = await db.exercises.toArray();
    expect(stored).toHaveLength(141);
    expect(stored.every((e) => !e.isCustom)).toBe(true);
    expect(new Set(stored.map((e) => e.id))).toEqual(
      new Set(EXERCISE_SEED.exercises.map((r) => r.id)),
    );
  });

  it('AC-EX01-02: 두 번 실행해도 141건이고 기존 레코드는 바뀌지 않는다', async () => {
    await ensureSeed(db);
    const before = await db.exercises.toArray();

    expect(await ensureSeed(db)).toBe(0);

    expect(await db.exercises.count()).toBe(141);
    expect(await db.exercises.toArray()).toEqual(before);
  });

  it('AC-EX01-03: 1건이 없으면 그 1건만 시드 고정값으로 다시 넣는다', async () => {
    await ensureSeed(db);
    await db.exercises.delete(TREADMILL_RUN_ID);
    // 나머지를 건드리지 않는지 보려고 다른 기본 운동 1건의 값을 바꿔 둔다
    const otherId = '0192a000-0000-7000-8000-000000000001';
    await db.exercises.update(otherId, { updatedAt: '2026-11-01T00:00:00.000Z' });
    const before = await db.exercises.toArray();

    expect(await ensureSeed(db)).toBe(1);

    expect(await db.exercises.count()).toBe(141);
    const restored = await db.exercises.get(TREADMILL_RUN_ID);
    expect(restored).toEqual(seedExercises().find((e) => e.id === TREADMILL_RUN_ID));
    expect(restored).toMatchObject({
      name: '트레드밀 러닝',
      createdAt: EXERCISE_SEED.seededAt,
      updatedAt: EXERCISE_SEED.seededAt,
    });
    const others = (await db.exercises.toArray()).filter((e) => e.id !== TREADMILL_RUN_ID);
    expect(others).toEqual(before);
  });

  it('사용자 정의 운동이 있어도 시드만 더한다', async () => {
    await db.exercises.add({
      id: '0192b000-0000-7000-8000-000000000001',
      name: '케이블 Y 레이즈',
      primaryMuscle: 'SHOULDERS',
      secondaryMuscles: [],
      equipment: 'CABLE',
      trackingType: 'WEIGHT_REPS',
      isCustom: true,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
      deletedAt: null,
    });

    expect(await ensureSeed(db)).toBe(141);
    expect(await db.exercises.count()).toBe(142);
  });

  it('두 연결에서 동시에 실행해도 141건이다(LC 8장 첫 실행 경합)', async () => {
    const other = env.open();
    const results = await Promise.all([ensureSeed(db), ensureSeed(other)]);

    expect(results.reduce((a, b) => a + b, 0)).toBe(141);
    expect(await db.exercises.count()).toBe(141);
  });
});
