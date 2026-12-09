// 루틴 저장소 (T1 1.3·2.2·2.3절, T5 4.5~4.7·7.1절)
import { RANGES, TEXT_LIMITS } from '../../domain/constants';
import {
  RoutineExerciseUnavailableError,
  RoutineNotFoundError,
  RoutineValidationError,
} from '../../domain/errors';
import {
  checkRoutineExerciseTrackingFields,
  RoutineExerciseBaseSchema,
  type FieldIssue,
} from '../../domain/schemas';
import type { Exercise, IsoDateTime, Routine, RoutineExercise, UUID } from '../../domain/types';
import { isAlive, type NewEntity, type QueryOptions } from '../repositories/common';
import type {
  RoutineExerciseInput,
  RoutineInput,
  RoutineRepository,
  RoutineWithExercises,
} from '../repositories/routineRepository';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';

type ItemFields = NewEntity<RoutineExercise>;

const ItemFieldsSchema = RoutineExerciseBaseSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});

const ITEM_FIELDS = [
  'routineId',
  'exerciseId',
  'orderIndex',
  'targetSets',
  'targetReps',
  'targetWeight',
  'targetDurationSec',
  'restSec',
] as const satisfies readonly (keyof ItemFields)[];

/** 범위 위반 문구 (T5 4.6절). 저장 범위는 RANGES를 따른다(스테퍼 하한과 다를 수 있다, T1 4.4절). */
const RANGE_MESSAGES: Partial<Record<keyof ItemFields, string>> = {
  targetSets: `${RANGES.targetSets.min}~${RANGES.targetSets.max} 사이로 입력해 주세요`,
  targetReps: `${RANGES.targetReps.min}~${RANGES.targetReps.max}회 사이로 입력해 주세요`,
  targetWeight: `${RANGES.targetWeight.min}~${RANGES.targetWeight.max} kg 사이로 입력해 주세요`,
  targetDurationSec: `${RANGES.targetDurationSec.min}~${RANGES.targetDurationSec.max}초 사이로 입력해 주세요`,
  restSec: `${RANGES.restSec.min}~${RANGES.restSec.max}초 사이로 입력해 주세요`,
};

export class DexieRoutineRepository implements RoutineRepository {
  private readonly db: FitnessDb;
  private readonly routines: EntityStore<Routine>;
  private readonly items: EntityStore<RoutineExercise>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.routines = new EntityStore(db.routines, deps);
    this.items = new EntityStore(db.routineExercises, deps);
  }

  async list(): Promise<Routine[]> {
    const routines = await this.routines.list();
    return routines.sort(compareRoutines);
  }

  getWithExercises(id: UUID, options: QueryOptions = {}): Promise<RoutineWithExercises | undefined> {
    const { db } = this;
    return db.transaction('r', [db.routines, db.routineExercises], async () => {
      const routine = await this.routines.getById(id, options);
      if (!routine) return undefined;
      // 삭제된 루틴은 함께 지워진(같은 deletedAt) 항목을 보여 준다(T1 1.3절).
      const exercises = await db.routineExercises
        .where('routineId')
        .equals(id)
        .filter((item) => item.deletedAt === routine.deletedAt)
        .sortBy('orderIndex');
      return { routine, exercises };
    });
  }

  async save(
    input: RoutineInput,
    items: readonly RoutineExerciseInput[],
  ): Promise<RoutineWithExercises> {
    const name = input.name.trim();
    const note = (input.note ?? '').trim();
    validateRoutineFields(name, note, items);

    const { db } = this;
    return db.transaction('rw', [db.routines, db.routineExercises, db.exercises], async () => {
      const at = this.routines.now();
      let current: Routine | undefined;
      let currentItems: RoutineExercise[] = [];
      if (input.id !== undefined) {
        current = await db.routines.get(input.id);
        if (!isAlive(current)) throw new RoutineNotFoundError('삭제된 루틴이라 저장하지 못했어요.');
        currentItems = await db.routineExercises
          .where('routineId')
          .equals(input.id)
          .filter(isAlive)
          .toArray();
      }
      const routine: Routine = current
        ? { ...current, name, note, updatedAt: at }
        : { ...this.routines.build({ name, note }), createdAt: at, updatedAt: at };
      const routineId = routine.id;

      const exercises = await this.loadAliveExercises(items);
      const byId = new Map(currentItems.map((item) => [item.id, item]));
      const unchanged = new Set<RoutineExercise>();
      const issues: FieldIssue[] = [];
      const next = items.map((item, orderIndex): RoutineExercise => {
        const existing = item.id !== undefined ? byId.get(item.id) : undefined;
        if (item.id !== undefined) {
          if (existing) byId.delete(item.id);
          else issues.push({ path: `items.${orderIndex}.id`, message: '이 루틴의 항목이 아니에요' });
        }
        const fields: ItemFields = {
          routineId,
          exerciseId: item.exerciseId,
          orderIndex,
          targetSets: item.targetSets,
          targetReps: item.targetReps,
          targetWeight: item.targetWeight,
          targetDurationSec: item.targetDurationSec,
          restSec: item.restSec !== undefined ? item.restSec : (existing?.restSec ?? null),
        };
        issues.push(...checkItem(fields, exercises.get(item.exerciseId)!, `items.${orderIndex}`));
        if (!existing) return { ...this.items.build(fields), createdAt: at, updatedAt: at };
        if (ITEM_FIELDS.every((key) => existing[key] === fields[key])) {
          unchanged.add(existing);
          return existing;
        }
        return { ...existing, ...fields, updatedAt: at };
      });
      if (issues.length > 0) throw new RoutineValidationError(issues[0]!.message, issues);

      // byId에 남은 항목은 폼에서 빠진 항목이다(T5 4.5절).
      const removed = [...byId.values()].map((item) => softDeleted(item, at));
      const written = next.filter((item) => !unchanged.has(item));
      // 바뀐 값이 없으면 쓰지 않는다. 항목만 바뀌어도 루틴 updatedAt을 올려 목록 순서에 반영한다.
      const itemsChanged = removed.length > 0 || written.length > 0;
      if (current && !itemsChanged && current.name === name && current.note === note) {
        return { routine: current, exercises: next };
      }
      await db.routines.put(routine);
      await db.routineExercises.bulkPut([...removed, ...written]);
      return { routine, exercises: next };
    });
  }

  remove(id: UUID): Promise<Routine> {
    const { db } = this;
    return db.transaction('rw', [db.routines, db.routineExercises, db.weeklyPlans], async () => {
      const current = await db.routines.get(id);
      if (!current) throw new RoutineNotFoundError('루틴을 찾을 수 없어요.');
      if (!isAlive(current)) return current;

      const at = this.routines.now();
      const deleted: Routine = { ...current, deletedAt: at, updatedAt: at };
      await db.routines.put(deleted);
      const items = await db.routineExercises.where('routineId').equals(id).filter(isAlive).toArray();
      await db.routineExercises.bulkPut(items.map((item) => softDeleted(item, at)));
      const plans = await db.weeklyPlans.where('routineId').equals(id).filter(isAlive).toArray();
      await db.weeklyPlans.bulkPut(plans.map((plan) => softDeleted(plan, at)));
      return deleted;
    });
  }

  restore(id: UUID, deletedAt: IsoDateTime): Promise<Routine> {
    const { db } = this;
    return db.transaction(
      'rw',
      [db.routines, db.routineExercises, db.weeklyPlans, db.exercises],
      async () => {
        const current = await db.routines.get(id);
        if (!current) throw new RoutineNotFoundError('루틴을 찾을 수 없어요.');
        if (current.deletedAt === null) return current;
        if (current.deletedAt !== deletedAt) throw new RoutineNotFoundError('되돌릴 루틴이 없어요.');

        const at = this.routines.now();
        const restored: Routine = { ...current, deletedAt: null, updatedAt: at };
        await db.routines.put(restored);

        // 함께 지워진(같은 deletedAt) 항목만 되살린다. 그 사이 삭제된 운동의 항목은 두지 않는다(T1 2.3절).
        const items = await db.routineExercises
          .where('routineId')
          .equals(id)
          .filter((item) => item.deletedAt === deletedAt)
          .toArray();
        const exercises = await db.exercises.bulkGet(items.map((item) => item.exerciseId));
        await db.routineExercises.bulkPut(
          items
            .filter((_, i) => isAlive(exercises[i]))
            .map((item) => ({ ...item, deletedAt: null, updatedAt: at })),
        );

        // 그 사이 같은 요일에 다른 배정이 생겼으면 그 요일은 되살리지 않는다(요일당 1개, T5 7.1절).
        const plans = await db.weeklyPlans
          .where('routineId')
          .equals(id)
          .filter((plan) => plan.deletedAt === deletedAt)
          .toArray();
        const taken = new Set(
          (await db.weeklyPlans.filter(isAlive).toArray()).map((plan) => plan.dayOfWeek),
        );
        await db.weeklyPlans.bulkPut(
          plans
            .filter((plan) => !taken.has(plan.dayOfWeek))
            .map((plan) => ({ ...plan, deletedAt: null, updatedAt: at })),
        );
        return restored;
      },
    );
  }

  /**
   * 항목이 가리키는 운동이 모두 살아 있는지 확인하고 id → 운동 맵을 돌려준다(T1 2.3절).
   * `exerciseId` 중복은 운동 상태보다 먼저 검사한다.
   */
  private async loadAliveExercises(
    items: readonly RoutineExerciseInput[],
  ): Promise<Map<UUID, Exercise>> {
    const ids = items.map((item) => item.exerciseId);
    const duplicates = ids
      .map((id, i) => (ids.indexOf(id) !== i ? i : -1))
      .filter((i) => i >= 0)
      .map((i) => ({ path: `items.${i}.exerciseId`, message: '같은 운동이 두 번 들어 있어요' }));
    if (duplicates.length > 0) {
      throw new RoutineValidationError('같은 운동이 두 번 들어 있어요.', duplicates);
    }
    const found = await this.db.exercises.bulkGet(ids);
    const unavailable = ids.filter((_, i) => !isAlive(found[i]));
    if (unavailable.length > 0) throw new RoutineExerciseUnavailableError(unavailable);
    return new Map(found.map((exercise) => [exercise!.id, exercise!]));
  }
}

function validateRoutineFields(
  name: string,
  note: string,
  items: readonly RoutineExerciseInput[],
): void {
  // 길이는 입력칸 maxLength와 같은 UTF-16 단위로 센다(T5 4.6절).
  if (name.length < TEXT_LIMITS.routineName.min) {
    throw new RoutineValidationError('루틴 이름을 입력해 주세요', [
      { path: 'name', message: '루틴 이름을 입력해 주세요' },
    ]);
  }
  if (name.length > TEXT_LIMITS.routineName.max) {
    const message = `${TEXT_LIMITS.routineName.max}자 이내로 입력해 주세요`;
    throw new RoutineValidationError(message, [{ path: 'name', message }]);
  }
  if (note.length > TEXT_LIMITS.routineNote.max) {
    const message = `메모는 ${TEXT_LIMITS.routineNote.max}자 이내로 입력해 주세요`;
    throw new RoutineValidationError(message, [{ path: 'note', message }]);
  }
  if (items.length === 0) {
    throw new RoutineValidationError('운동을 하나 이상 추가해 주세요', [
      { path: 'items', message: '운동을 하나 이상 추가해 주세요' },
    ]);
  }
}

/** 범위(Zod)와 기록 유형별 필수·null 규칙을 검사한다(T1 2.3·8.1절). 맞지 않는 필드는 고치지 않고 거부한다. */
function checkItem(fields: ItemFields, exercise: Exercise, prefix: string): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const parsed = ItemFieldsSchema.safeParse(fields);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0]) as keyof ItemFields;
      issues.push({ path: `${prefix}.${key}`, message: RANGE_MESSAGES[key] ?? issue.message });
    }
  }
  for (const issue of checkRoutineExerciseTrackingFields(fields, exercise.trackingType)) {
    issues.push({ path: `${prefix}.${issue.path}`, message: issue.message });
  }
  return issues;
}

function softDeleted<T extends { deletedAt: IsoDateTime | null; updatedAt: IsoDateTime }>(
  entity: T,
  at: IsoDateTime,
): T {
  return { ...entity, deletedAt: at, updatedAt: at };
}

/** `updatedAt` 최신순, 같으면 id 오름차순 (T5 3절) */
function compareRoutines(a: Routine, b: Routine): number {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
