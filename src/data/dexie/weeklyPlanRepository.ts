// 요일별 루틴 배정 저장소 (T1 2.4절, T5 5.1·5.5절)
import { RoutineNotFoundError, WeeklyPlanNotFoundError } from '../../domain/errors';
import type { DayOfWeek, IsoDateTime, UUID, WeeklyPlan } from '../../domain/types';
import { isAlive } from '../repositories/common';
import type { WeeklyPlanRepository } from '../repositories/weeklyPlanRepository';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';

export class DexieWeeklyPlanRepository implements WeeklyPlanRepository {
  private readonly db: FitnessDb;
  private readonly store: EntityStore<WeeklyPlan>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.store = new EntityStore(db.weeklyPlans, deps);
  }

  async listForWeek(): Promise<WeeklyPlan[]> {
    const plans = await this.store.list();
    // 같은 요일이 여럿이면(가져오기 등) 최신 1건만 쓴다(T5 5.5절). 읽기에서는 정리하지 않는다.
    const latest = new Map<DayOfWeek, WeeklyPlan>();
    for (const plan of plans.sort(compareLatestFirst)) {
      if (!latest.has(plan.dayOfWeek)) latest.set(plan.dayOfWeek, plan);
    }
    return [...latest.values()].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  }

  async getForDay(dayOfWeek: DayOfWeek): Promise<WeeklyPlan | undefined> {
    assertDayOfWeek(dayOfWeek);
    const plans = await this.aliveForDay(dayOfWeek);
    return plans[0];
  }

  async assign(dayOfWeek: DayOfWeek, routineId: UUID): Promise<WeeklyPlan> {
    assertDayOfWeek(dayOfWeek);
    const { db } = this;
    return db.transaction('rw', [db.weeklyPlans, db.routines], async () => {
      const routine = await db.routines.get(routineId);
      if (!isAlive(routine)) {
        throw new RoutineNotFoundError('삭제된 루틴이에요. 다른 루틴을 골라 주세요.');
      }
      const at = this.store.now();
      const [current, ...extra] = await this.aliveForDay(dayOfWeek);
      if (extra.length > 0) await db.weeklyPlans.bulkPut(extra.map((plan) => softDeleted(plan, at)));

      if (!current) {
        // 휴식일이면 삭제된 레코드를 되살리지 않고 새로 만든다(T5 5.1절).
        const created: WeeklyPlan = {
          ...this.store.build({ dayOfWeek, routineId }),
          createdAt: at,
          updatedAt: at,
        };
        await db.weeklyPlans.add(created);
        return created;
      }
      if (current.routineId === routineId) return current;
      const next: WeeklyPlan = { ...current, routineId, updatedAt: at };
      await db.weeklyPlans.put(next);
      return next;
    });
  }

  async unassign(dayOfWeek: DayOfWeek): Promise<WeeklyPlan | undefined> {
    assertDayOfWeek(dayOfWeek);
    const { db } = this;
    return db.transaction('rw', db.weeklyPlans, async () => {
      const plans = await this.aliveForDay(dayOfWeek);
      if (plans.length === 0) return undefined;
      const at = this.store.now();
      const deleted = plans.map((plan) => softDeleted(plan, at));
      await db.weeklyPlans.bulkPut(deleted);
      return deleted[0];
    });
  }

  async restore(id: UUID, deletedAt: IsoDateTime): Promise<WeeklyPlan | undefined> {
    const { db } = this;
    return db.transaction('rw', [db.weeklyPlans, db.routines], async () => {
      const plan = await db.weeklyPlans.get(id);
      if (!plan || plan.deletedAt !== deletedAt) throw new WeeklyPlanNotFoundError();
      // 요일당 1개를 지킨다(T5 5.1절). 그 사이 생긴 배정이 있으면 되살리지 않는다.
      if ((await this.aliveForDay(plan.dayOfWeek)).length > 0) return undefined;
      if (!isAlive(await db.routines.get(plan.routineId))) {
        throw new RoutineNotFoundError('삭제된 루틴이라 되돌리지 못했어요.');
      }
      const restored: WeeklyPlan = { ...plan, deletedAt: null, updatedAt: this.store.now() };
      await db.weeklyPlans.put(restored);
      return restored;
    });
  }

  /** 그 요일의 살아 있는 배정, 최신순 */
  private async aliveForDay(dayOfWeek: DayOfWeek): Promise<WeeklyPlan[]> {
    const plans = await this.db.weeklyPlans
      .where('dayOfWeek')
      .equals(dayOfWeek)
      .filter(isAlive)
      .toArray();
    return plans.sort(compareLatestFirst);
  }
}

function assertDayOfWeek(dayOfWeek: number): asserts dayOfWeek is DayOfWeek {
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    throw new RangeError(`dayOfWeek는 0~6 정수여야 해요: ${dayOfWeek}`);
  }
}

function softDeleted(plan: WeeklyPlan, at: IsoDateTime): WeeklyPlan {
  return { ...plan, deletedAt: at, updatedAt: at };
}

/** `updatedAt` 최신순, 같으면 id 내림차순(UUID v7은 나중에 만든 것이 크다) */
function compareLatestFirst(a: WeeklyPlan, b: WeeklyPlan): number {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}
