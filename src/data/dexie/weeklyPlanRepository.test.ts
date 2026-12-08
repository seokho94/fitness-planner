import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RoutineNotFoundError, WeeklyPlanNotFoundError } from '../../domain/errors';
import type { DayOfWeek, Routine, UUID, WeeklyPlan } from '../../domain/types';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import type { FitnessDb } from './db';
import { DexieWeeklyPlanRepository } from './weeklyPlanRepository';

const LATER = '2026-10-07T09:05:00.000Z';
const SEED_AT = '2026-10-01T00:00:00.000Z';
const ROUTINE_A = '01999a3c-0000-7000-8000-00000000000a';
const ROUTINE_B = '01999a3c-0000-7000-8000-00000000000b';
const ROUTINE_DELETED = '01999a3c-0000-7000-8000-00000000000d';

function routine(id: UUID, name: string, deletedAt: string | null = null): Routine {
  return { id, createdAt: SEED_AT, updatedAt: SEED_AT, deletedAt, name, note: '' };
}

describe('DexieWeeklyPlanRepository (T1 2.4절, T5 5.1·5.5절)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let repo: DexieWeeklyPlanRepository;

  beforeEach(async () => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    repo = new DexieWeeklyPlanRepository(db, { clock });
    await db.routines.bulkAdd([
      routine(ROUTINE_A, '상체 A'),
      routine(ROUTINE_B, '하체 A'),
      routine(ROUTINE_DELETED, '삭제됨', SEED_AT),
    ]);
  });

  afterEach(() => {
    env.close();
  });

  async function aliveForDay(dayOfWeek: DayOfWeek): Promise<WeeklyPlan[]> {
    const plans = await db.weeklyPlans.where('dayOfWeek').equals(dayOfWeek).toArray();
    return plans.filter((p) => p.deletedAt === null);
  }

  it('휴식일에 배정하면 새 레코드를 만든다', async () => {
    const plan = await repo.assign(1, ROUTINE_A);
    expect(plan).toMatchObject({ dayOfWeek: 1, routineId: ROUTINE_A, createdAt: TEST_NOW, deletedAt: null });
    expect(await repo.getForDay(1)).toEqual(plan);
  });

  it('같은 요일에 다른 루틴을 배정하면 기존 레코드의 routineId를 바꾸고 살아 있는 배정은 1건이다', async () => {
    const first = await repo.assign(4, ROUTINE_A);
    clock.set(LATER);
    const second = await repo.assign(4, ROUTINE_B);

    expect(second).toMatchObject({ id: first.id, routineId: ROUTINE_B, updatedAt: LATER });
    expect(await aliveForDay(4)).toEqual([second]);
    expect(await db.weeklyPlans.count()).toBe(1);
  });

  it('같은 루틴을 다시 배정하면 쓰지 않는다', async () => {
    const first = await repo.assign(4, ROUTINE_A);
    clock.set(LATER);
    expect(await repo.assign(4, ROUTINE_A)).toEqual(first);
  });

  it('같은 루틴을 여러 요일에 배정할 수 있다', async () => {
    await repo.assign(1, ROUTINE_A);
    await repo.assign(4, ROUTINE_A);
    expect((await repo.listForWeek()).map((p) => [p.dayOfWeek, p.routineId])).toEqual([
      [1, ROUTINE_A],
      [4, ROUTINE_A],
    ]);
  });

  it('unassign은 soft delete하고, 다시 배정하면 새 레코드를 만든다', async () => {
    const first = await repo.assign(2, ROUTINE_A);
    clock.set(LATER);
    const removed = await repo.unassign(2);
    expect(removed).toMatchObject({ id: first.id, deletedAt: LATER });
    expect(await repo.getForDay(2)).toBeUndefined();
    expect(await repo.unassign(2)).toBeUndefined();

    const again = await repo.assign(2, ROUTINE_B);
    expect(again.id).not.toBe(first.id);
    expect(await aliveForDay(2)).toEqual([again]);
  });

  it('삭제된 루틴이나 없는 루틴은 배정할 수 없다', async () => {
    await expect(repo.assign(1, ROUTINE_DELETED)).rejects.toBeInstanceOf(RoutineNotFoundError);
    await expect(repo.assign(1, '01999a3c-0000-7000-8000-0000000000ff')).rejects.toThrow(
      '삭제된 루틴이에요. 다른 루틴을 골라 주세요.',
    );
    expect(await db.weeklyPlans.count()).toBe(0);
  });

  it('요일 값이 0~6 정수가 아니면 RangeError', async () => {
    const invalid = (n: number) => n as DayOfWeek;
    await expect(repo.assign(invalid(7), ROUTINE_A)).rejects.toBeInstanceOf(RangeError);
    await expect(repo.getForDay(invalid(1.5))).rejects.toBeInstanceOf(RangeError);
    await expect(repo.unassign(invalid(-1))).rejects.toBeInstanceOf(RangeError);
  });

  it('같은 요일에 살아 있는 배정이 여럿이면 읽을 때 최신 1건만 쓰고, 배정할 때 나머지를 지운다 (T5 5.5절)', async () => {
    const older: WeeklyPlan = {
      id: '01999a3c-3333-7000-8000-000000000001',
      createdAt: SEED_AT,
      updatedAt: SEED_AT,
      deletedAt: null,
      dayOfWeek: 3,
      routineId: ROUTINE_A,
    };
    const newer: WeeklyPlan = { ...older, id: '01999a3c-3333-7000-8000-000000000002', updatedAt: TEST_NOW, routineId: ROUTINE_B };
    await db.weeklyPlans.bulkAdd([older, newer]);

    expect(await repo.getForDay(3)).toEqual(newer);
    expect(await repo.listForWeek()).toEqual([newer]);

    clock.set(LATER);
    const assigned = await repo.assign(3, ROUTINE_A);
    expect(assigned).toMatchObject({ id: newer.id, routineId: ROUTINE_A });
    expect(await aliveForDay(3)).toEqual([assigned]);
    expect((await db.weeklyPlans.get(older.id))?.deletedAt).toBe(LATER);
  });

  it('listForWeek는 dayOfWeek 오름차순으로 돌려준다', async () => {
    await repo.assign(6, ROUTINE_A);
    await repo.assign(0, ROUTINE_B);
    await repo.assign(3, ROUTINE_A);
    expect((await repo.listForWeek()).map((p) => p.dayOfWeek)).toEqual([0, 3, 6]);
  });
  describe('restore (T5 5.4·5.6절 휴식일 지정 실행 취소)', () => {
    it('같은 deletedAt인 배정을 되살린다', async () => {
      const plan = await repo.assign(4, ROUTINE_A);
      clock.set(LATER);
      const deleted = await repo.unassign(4);
      const restored = await repo.restore(plan.id, LATER);
      expect(restored).toMatchObject({ id: plan.id, deletedAt: null, routineId: ROUTINE_A });
      expect(deleted?.deletedAt).toBe(LATER);
      expect(await aliveForDay(4)).toEqual([restored]);
    });

    it('그 사이 같은 요일에 다른 배정이 생겼으면 되살리지 않는다', async () => {
      const plan = await repo.assign(4, ROUTINE_A);
      clock.set(LATER);
      await repo.unassign(4);
      const other = await repo.assign(4, ROUTINE_B);
      expect(await repo.restore(plan.id, LATER)).toBeUndefined();
      expect(await aliveForDay(4)).toEqual([other]);
    });

    it('deletedAt이 다르거나 없는 배정이면 WeeklyPlanNotFoundError', async () => {
      const plan = await repo.assign(4, ROUTINE_A);
      await expect(repo.restore(plan.id, LATER)).rejects.toBeInstanceOf(WeeklyPlanNotFoundError);
      await expect(repo.restore('01999a3c-3333-7000-8000-0000000000ff', LATER)).rejects.toBeInstanceOf(
        WeeklyPlanNotFoundError,
      );
    });

    it('가리키는 루틴이 삭제됐으면 RoutineNotFoundError', async () => {
      const plan = await repo.assign(4, ROUTINE_A);
      clock.set(LATER);
      await repo.unassign(4);
      await db.routines.update(ROUTINE_A, { deletedAt: LATER });
      await expect(repo.restore(plan.id, LATER)).rejects.toBeInstanceOf(RoutineNotFoundError);
    });
  });
});
