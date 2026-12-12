// 운동 저장소 (T1 1.3·2.1·4.3·8.2절, T3 2·7·8장)
import {
  BuiltInExerciseReadOnlyError,
  DuplicateExerciseNameError,
  ExerciseInUseError,
  ExerciseNotFoundError,
  ExerciseValidationError,
  TrackingTypeLockedError,
} from '../../domain/errors';
import { isValidExerciseName, normalizeName, sanitizeExerciseName } from '../../domain/exerciseName';
import { ExerciseBaseSchema } from '../../domain/schemas';
import type { Exercise, IsoDateTime, UUID } from '../../domain/types';
import { isAlive, type EntityChanges, type QueryOptions } from '../repositories/common';
import type {
  ExerciseFilter,
  ExerciseInput,
  ExerciseRepository,
  ExerciseUsage,
} from '../repositories/exerciseRepository';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';

// 이름 길이는 코드 포인트로 따로 센다(T3 2.2절). 스키마의 문자열 길이(UTF-16)는 쓰지 않는다.
const ExerciseFieldsSchema = ExerciseBaseSchema.omit({ name: true });

const nameCollator = new Intl.Collator('ko', { sensitivity: 'base', numeric: true });

const EDITABLE_FIELDS = [
  'name',
  'primaryMuscle',
  'secondaryMuscles',
  'equipment',
  'trackingType',
] as const satisfies readonly (keyof ExerciseInput & keyof Exercise)[];

export class DexieExerciseRepository implements ExerciseRepository {
  private readonly db: FitnessDb;
  private readonly store: EntityStore<Exercise>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.store = new EntityStore(db.exercises, deps);
  }

  async list(filter: ExerciseFilter = {}): Promise<Exercise[]> {
    const muscles = filter.muscles?.length ? new Set(filter.muscles) : undefined;
    const equipments = filter.equipments?.length ? new Set(filter.equipments) : undefined;
    // 전체를 읽은 뒤 메모리에서 거른다(T3 2.3절).
    const exercises = await this.store.list();
    return exercises
      .filter(
        (e) =>
          (!muscles || muscles.has(e.primaryMuscle)) && (!equipments || equipments.has(e.equipment)),
      )
      .sort(compareExercises);
  }

  getById(id: UUID, options: QueryOptions = {}): Promise<Exercise | undefined> {
    return this.store.getById(id, options);
  }

  save(input: ExerciseInput): Promise<Exercise> {
    const fields = toFields(input);
    const { id } = input;
    return this.db.transaction(
      'rw',
      [this.db.exercises, this.db.workoutSets, this.db.routineExercises],
      async () => {
        if (id === undefined) {
          const created = this.store.build({ ...fields, isCustom: true });
          validate(created);
          await this.assertNameAvailable(created.name);
          await this.db.exercises.add(created);
          return created;
        }

        const current = await this.db.exercises.get(id);
        if (!current) throw new ExerciseNotFoundError();
        if (!current.isCustom) throw new BuiltInExerciseReadOnlyError();
        if (!isAlive(current)) throw new ExerciseNotFoundError('이미 삭제된 운동이에요.');

        const changes = diff(current, fields);
        // 바뀐 값이 없으면 쓰지 않는다(T3 7.2절).
        if (Object.keys(changes).length === 0) return current;
        if (changes.trackingType !== undefined && (await this.hasReferences(id))) {
          throw new TrackingTypeLockedError();
        }
        const next = this.store.applyChanges(current, changes);
        validate(next);
        await this.assertNameAvailable(next.name, id);
        await this.db.exercises.put(next);
        return next;
      },
    );
  }

  remove(id: UUID): Promise<Exercise> {
    const { db } = this;
    return db.transaction(
      'rw',
      [db.exercises, db.routineExercises, db.workoutSets, db.workoutSessions],
      async () => {
        const current = await db.exercises.get(id);
        if (!current) throw new ExerciseNotFoundError();
        if (!current.isCustom) throw new BuiltInExerciseReadOnlyError();
        if (!isAlive(current)) return current;
        if (await this.isUsedInProgress(id)) throw new ExerciseInUseError();

        const at = this.store.now();
        const deleted: Exercise = { ...current, deletedAt: at, updatedAt: at };
        await db.exercises.put(deleted);
        await this.removeFromRoutines(id, at);
        return deleted;
      },
    );
  }

  restore(id: UUID, deletedAt: IsoDateTime): Promise<Exercise> {
    const { db } = this;
    return db.transaction('rw', [db.exercises, db.routines, db.routineExercises], async () => {
      const current = await db.exercises.get(id);
      if (!current) throw new ExerciseNotFoundError();
      // isAlive는 타입 가드라 false 쪽에서 current가 never로 좁혀진다. 값으로 직접 비교한다.
      if (current.deletedAt === null) return current;
      try {
        await this.assertNameAvailable(current.name, id);
      } catch (error) {
        if (error instanceof DuplicateExerciseNameError) {
          throw new DuplicateExerciseNameError('같은 이름의 운동이 있어 되돌리지 못했어요');
        }
        throw error;
      }

      const at = this.store.now();
      const restored: Exercise = { ...current, deletedAt: null, updatedAt: at };
      await db.exercises.put(restored);
      await this.restoreToRoutines(id, deletedAt, at);
      return restored;
    });
  }

  isTrackingTypeLocked(id: UUID): Promise<boolean> {
    return this.db.transaction('r', [this.db.workoutSets, this.db.routineExercises], () =>
      this.hasReferences(id),
    );
  }

  getUsage(id: UUID): Promise<ExerciseUsage> {
    const { db } = this;
    return db.transaction(
      'r',
      [db.routines, db.routineExercises, db.workoutSets, db.workoutSessions],
      async () => {
        const sets = await db.workoutSets.where('exerciseId').equals(id).filter(isAlive).toArray();
        const items = await db.routineExercises
          .where('exerciseId')
          .equals(id)
          .filter(isAlive)
          .toArray();
        const routines = await db.routines.bulkGet([...new Set(items.map((i) => i.routineId))]);
        return {
          routineNames: routines
            .filter(isAlive)
            .map((r) => r.name)
            .sort(nameCollator.compare),
          setCount: sets.length,
          completedSetCount: sets.filter((s) => s.isCompleted).length,
          inUse: await this.isUsedInProgress(id),
        };
      },
    );
  }

  /** soft delete된 참조도 센다(T1 4.3절) */
  private async hasReferences(id: UUID): Promise<boolean> {
    const set = await this.db.workoutSets.where('exerciseId').equals(id).first();
    if (set) return true;
    const item = await this.db.routineExercises.where('exerciseId').equals(id).first();
    return item !== undefined;
  }

  /** 살아 있는 운동 중 자기 자신을 뺀 나머지와 중복 키를 비교한다(T3 2.2절) */
  private async assertNameAvailable(name: string, selfId?: UUID): Promise<void> {
    const key = normalizeName(name);
    const duplicate = await this.db.exercises
      .filter((e) => isAlive(e) && e.id !== selfId && normalizeName(e.name) === key)
      .first();
    if (duplicate) {
      throw new DuplicateExerciseNameError(`이미 있는 운동이에요: ${duplicate.name}`);
    }
  }

  /** 살아 있는 IN_PROGRESS 세션에 이 운동의 살아 있는 세트가 있는지 (T3 7.3절) */
  private async isUsedInProgress(id: UUID): Promise<boolean> {
    const sets = await this.db.workoutSets.where('exerciseId').equals(id).filter(isAlive).toArray();
    if (sets.length === 0) return false;
    const sessionIds = [...new Set(sets.map((s) => s.sessionId))];
    const sessions = await this.db.workoutSessions.bulkGet(sessionIds);
    return sessions.some((s) => isAlive(s) && s.status === 'IN_PROGRESS');
  }

  /** 참조하는 RoutineExercise를 같은 `at`으로 지우고 그 루틴의 남은 항목을 0부터 다시 매긴다(T3 7.3절) */
  private async removeFromRoutines(exerciseId: UUID, at: IsoDateTime): Promise<void> {
    const table = this.db.routineExercises;
    const items = await table.where('exerciseId').equals(exerciseId).filter(isAlive).toArray();
    if (items.length === 0) return;
    await table.bulkPut(items.map((item) => ({ ...item, deletedAt: at, updatedAt: at })));

    const routineIds = [...new Set(items.map((item) => item.routineId))];
    for (const routineId of routineIds) {
      const remaining = await table
        .where('routineId')
        .equals(routineId)
        .filter(isAlive)
        .sortBy('orderIndex');
      const renumbered = remaining
        .map((item, orderIndex) => ({ item, orderIndex }))
        .filter(({ item, orderIndex }) => item.orderIndex !== orderIndex)
        .map(({ item, orderIndex }) => ({ ...item, orderIndex, updatedAt: at }));
      if (renumbered.length > 0) await table.bulkPut(renumbered);
    }
  }

  /** `removeFromRoutines()`가 `deletedAt`으로 지운 항목을 원래 자리에 다시 끼운다(T3 7.3절) */
  private async restoreToRoutines(
    exerciseId: UUID,
    deletedAt: IsoDateTime,
    at: IsoDateTime,
  ): Promise<void> {
    const table = this.db.routineExercises;
    const items = await table
      .where('exerciseId')
      .equals(exerciseId)
      .filter((item) => item.deletedAt === deletedAt)
      .toArray();
    for (const item of items) {
      const routine = await this.db.routines.get(item.routineId);
      if (!isAlive(routine)) continue;
      const alive = await table
        .where('routineId')
        .equals(item.routineId)
        .filter(isAlive)
        .sortBy('orderIndex');
      // 같은 루틴 안에 같은 운동은 하나만 둔다(T1 2.3절).
      if (alive.some((other) => other.exerciseId === exerciseId)) continue;
      const orderIndex = Math.min(item.orderIndex, alive.length);
      const shifted = alive
        .filter((other) => other.orderIndex >= orderIndex)
        .map((other) => ({ ...other, orderIndex: other.orderIndex + 1, updatedAt: at }));
      await table.bulkPut([...shifted, { ...item, orderIndex, deletedAt: null, updatedAt: at }]);
    }
  }
}

type ExerciseFields = Pick<Exercise, (typeof EDITABLE_FIELDS)[number]>;

function toFields(input: ExerciseInput): ExerciseFields {
  return {
    name: sanitizeExerciseName(input.name),
    primaryMuscle: input.primaryMuscle,
    secondaryMuscles: [...input.secondaryMuscles],
    equipment: input.equipment,
    trackingType: input.trackingType,
  };
}

function diff(current: Exercise, fields: ExerciseFields): EntityChanges<Exercise> {
  const changes: EntityChanges<Exercise> = {};
  for (const key of EDITABLE_FIELDS) {
    if (!sameValue(current[key], fields[key])) Object.assign(changes, { [key]: fields[key] });
  }
  return changes;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return a === b;
}

function validate(exercise: Exercise): void {
  if (!isValidExerciseName(exercise.name)) {
    throw new ExerciseValidationError(
      exercise.name === '' ? '운동 이름을 입력해 주세요.' : '50자 이내로 입력해 주세요.',
    );
  }
  if (!ExerciseFieldsSchema.safeParse(exercise).success) throw new ExerciseValidationError();
  const { primaryMuscle, secondaryMuscles } = exercise;
  if (
    new Set(secondaryMuscles).size !== secondaryMuscles.length ||
    secondaryMuscles.includes(primaryMuscle)
  ) {
    throw new ExerciseValidationError('보조 부위를 다시 선택해 주세요.');
  }
}

/** 이름 가나다순, 같으면 id 오름차순 (T3 2.3절) */
function compareExercises(a: Exercise, b: Exercise): number {
  const byName = nameCollator.compare(a.name, b.name);
  if (byName !== 0) return byName;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
