// 운동 세션 저장소 (T1 2.5·4.2·7장, T6 4.1·4.2·4.6·4.7·6장)
import { DEFAULT_ROUTINE_EXERCISE_TARGETS, RANGES } from '../../domain/constants';
import {
  RoutineNotFoundError,
  SessionAlreadyInProgressError,
  SessionNotEditableError,
  SessionNotFoundError,
} from '../../domain/errors';
import { WorkoutSetBaseSchema } from '../../domain/schemas';
import type {
  Exercise,
  IsoDateTime,
  RoutineExercise,
  UUID,
  WorkoutSession,
  WorkoutSet,
} from '../../domain/types';
import { isAlive, type NewEntity, type QueryOptions } from '../repositories/common';
import type {
  AddExercisesResult,
  CompletedSessionDraft,
  CompletedSetDraft,
  InProgressSessions,
  RemovedExercise,
  SessionDetail,
  SessionRepository,
  StartedAtRange,
  StartSessionInput,
} from '../repositories/sessionRepository';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';
import { aliveSets, renumberSession, requireInProgress, softDeleted } from './sessionSets';
import { normalizeSetValues, SET_VALUE_FIELDS, validateSet } from './setValidation';

const { shape } = WorkoutSetBaseSchema;

export class DexieSessionRepository implements SessionRepository {
  private readonly db: FitnessDb;
  private readonly sessions: EntityStore<WorkoutSession>;
  private readonly sets: EntityStore<WorkoutSet>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.sessions = new EntityStore(db.workoutSessions, deps);
    this.sets = new EntityStore(db.workoutSets, deps);
  }

  start({ routineId }: StartSessionInput): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction(
      'rw',
      [db.workoutSessions, db.workoutSets, db.routines, db.routineExercises, db.exercises],
      async () => {
        if ((await this.listInProgress()).length > 0) throw new SessionAlreadyInProgressError();

        let items: RoutineExercise[] = [];
        if (routineId !== null) {
          if (!isAlive(await db.routines.get(routineId))) throw new RoutineNotFoundError();
          items = await db.routineExercises
            .where('routineId')
            .equals(routineId)
            .filter(isAlive)
            .sortBy('orderIndex');
        }

        const session = this.sessions.build({
          routineId,
          status: 'IN_PROGRESS',
          startedAt: this.sessions.now(),
          endedAt: null,
          note: '',
          restTimerEndsAt: null,
        });
        await db.workoutSessions.add(session);

        const exercises = await db.exercises.bulkGet(items.map((item) => item.exerciseId));
        const sets: WorkoutSet[] = [];
        let exerciseOrder = 0;
        items.forEach((item, i) => {
          const exercise = exercises[i];
          if (!exercise) return; // 운동 레코드가 없으면(데이터 손상) 건너뛴다
          const values = prefillValues(item, exercise);
          for (let setOrder = 0; setOrder < targetSetCount(item); setOrder++) {
            sets.push(this.sets.build(newSet(session.id, item.exerciseId, exerciseOrder, setOrder, values)));
          }
          exerciseOrder++;
        });
        if (sets.length > 0) await db.workoutSets.bulkAdd(sets);
        return session;
      },
    );
  }

  getInProgress(): Promise<InProgressSessions | null> {
    return this.db.transaction('r', this.db.workoutSessions, async () => {
      const [session, ...others] = await this.listInProgress();
      return session ? { session, others } : null;
    });
  }

  listCompleted({ from, to }: StartedAtRange): Promise<WorkoutSession[]> {
    // startedAt은 모두 UTC ISO(`…Z`)라 문자열 순서가 시각 순서와 같다.
    return this.db.workoutSessions
      .where('startedAt')
      .between(from, to, true, false)
      .filter((session) => isAlive(session) && session.status === 'COMPLETED')
      .toArray();
  }

  async getFirstCompletedStartedAt(): Promise<IsoDateTime | null> {
    const first = await this.db.workoutSessions
      .orderBy('startedAt')
      .filter((session) => isAlive(session) && session.status === 'COMPLETED')
      .first();
    return first?.startedAt ?? null;
  }

  listRecentCompleted(limit: number): Promise<WorkoutSession[]> {
    return this.db.workoutSessions
      .orderBy('startedAt')
      .reverse()
      .filter((session) => isAlive(session) && session.status === 'COMPLETED')
      .limit(limit)
      .toArray();
  }

  async listByIds(ids: readonly UUID[]): Promise<WorkoutSession[]> {
    const sessions = await this.db.workoutSessions.bulkGet([...new Set(ids)]);
    return sessions.filter((session): session is WorkoutSession => session !== undefined);
  }

  addExercises(sessionId: UUID, exerciseIds: readonly UUID[]): Promise<AddExercisesResult> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets, db.exercises], async () => {
      await requireInProgress(db, sessionId);
      const current = await aliveSets(db, sessionId);
      const present = new Set(current.map((set) => set.exerciseId));
      const exercises = await db.exercises.bulkGet([...exerciseIds]);

      let exerciseOrder = Math.max(-1, ...current.map((set) => set.exerciseOrder)) + 1;
      const sets: WorkoutSet[] = [];
      const skippedExerciseIds: UUID[] = [];
      exerciseIds.forEach((exerciseId, i) => {
        if (present.has(exerciseId) || !isAlive(exercises[i])) {
          skippedExerciseIds.push(exerciseId);
          return;
        }
        present.add(exerciseId);
        const values = { weight: null, reps: null, durationSec: null };
        sets.push(this.sets.build(newSet(sessionId, exerciseId, exerciseOrder++, 0, values)));
      });
      if (sets.length > 0) await db.workoutSets.bulkAdd(sets);
      return { sets, skippedExerciseIds };
    });
  }

  removeExercise(sessionId: UUID, exerciseId: UUID): Promise<RemovedExercise> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      await requireInProgress(db, sessionId);
      const at = this.sets.now();
      const block = (await aliveSets(db, sessionId)).filter((set) => set.exerciseId === exerciseId);
      if (block.length > 0) {
        await db.workoutSets.bulkPut(block.map((set) => softDeleted(set, at)));
        await renumberSession(db, sessionId, at);
      }
      return { sessionId, exerciseId, deletedAt: at, setIds: block.map((set) => set.id) };
    });
  }

  restoreExercise(removed: RemovedExercise): Promise<WorkoutSet[]> {
    const { db } = this;
    const { sessionId, exerciseId, deletedAt } = removed;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      await requireInProgress(db, sessionId);
      const all = await db.workoutSets.where('sessionId').equals(sessionId).toArray();
      if (all.some((set) => isAlive(set) && set.exerciseId === exerciseId)) return [];
      const at = this.sets.now();
      const revived = all
        .filter((set) => set.exerciseId === exerciseId && set.deletedAt === deletedAt)
        .map((set) => ({
          ...set,
          deletedAt: null,
          updatedAt: at,
          exerciseOrder: set.exerciseOrder - 0.5,
        }));
      if (revived.length === 0) return [];
      const ids = new Set(revived.map((set) => set.id));
      const written = await renumberSession(db, sessionId, at, revived);
      return written.filter((set) => ids.has(set.id)).sort((a, b) => a.setOrder - b.setOrder);
    });
  }

  setRestTimer(sessionId: UUID, endsAt: IsoDateTime | null): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction('rw', db.workoutSessions, async () => {
      const session = await requireInProgress(db, sessionId);
      const next = this.sessions.applyChanges(session, { restTimerEndsAt: endsAt });
      await db.workoutSessions.put(next);
      return next;
    });
  }

  finish(sessionId: UUID): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      const session = await requireInProgress(db, sessionId);
      const sets = await aliveSets(db, sessionId);
      const at = this.sessions.now();
      if (!sets.some((set) => set.isCompleted)) return this.deleteSession(session, sets, at);

      const open = sets.filter((set) => !set.isCompleted);
      if (open.length > 0) {
        await db.workoutSets.bulkPut(open.map((set) => softDeleted(set, at)));
        await renumberSession(db, sessionId, at);
      }
      const completed: WorkoutSession = {
        ...session,
        status: 'COMPLETED',
        // 기기 시계가 되돌려져 startedAt보다 이르면 startedAt으로 둔다(T6 4.6.3절).
        endedAt: at < session.startedAt ? session.startedAt : at,
        restTimerEndsAt: null,
        updatedAt: at,
      };
      await db.workoutSessions.put(completed);
      return completed;
    });
  }

  cancel(sessionId: UUID): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      const session = await requireInProgress(db, sessionId);
      return this.deleteSession(session, await aliveSets(db, sessionId), this.sessions.now());
    });
  }

  restore(sessionId: UUID): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      const session = await db.workoutSessions.get(sessionId);
      if (!session) throw new SessionNotFoundError();
      if (session.deletedAt === null) return session;
      // 직전 status가 IN_PROGRESS일 때만 진행 중 1개 검사를 한다(T1 7.1절).
      if (session.status === 'IN_PROGRESS' && (await this.listInProgress()).length > 0) {
        throw new SessionAlreadyInProgressError();
      }

      const at = this.sessions.now();
      const restored: WorkoutSession = {
        ...session,
        deletedAt: null,
        restTimerEndsAt: null,
        updatedAt: at,
      };
      await db.workoutSessions.put(restored);
      const sets = await db.workoutSets
        .where('sessionId')
        .equals(sessionId)
        .filter((set) => set.deletedAt === session.deletedAt)
        .toArray();
      await db.workoutSets.bulkPut(sets.map((set) => ({ ...set, deletedAt: null, updatedAt: at })));
      return restored;
    });
  }

  updateCompleted(sessionId: UUID, draft: CompletedSessionDraft): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets, db.exercises], async () => {
      const session = await requireCompleted(db, sessionId);
      const at = this.sessions.now();
      const { startedAt, endedAt } = draft;
      if (!(startedAt <= endedAt && endedAt <= at)) {
        throw new RangeError('세션 시각은 startedAt <= endedAt <= 지금이어야 한다');
      }

      const stored = await aliveSets(db, sessionId);
      const byId = new Map(stored.map((set) => [set.id, set]));
      const removedIds = new Set(draft.removedSetIds);
      const draftIds = new Set(draft.sets.map((set) => set.id));

      // 초안 순서대로 다음 값을 만들고, 초안에 없는 살아 있는 세트(다른 탭이 추가)는 뒤에 붙인다.
      const rows: Array<{ next: WorkoutSet; valuesChanged: boolean }> = [];
      for (const item of draft.sets) {
        if (item.id === null) {
          rows.push({
            next: this.sets.build(addedSet(sessionId, item, endedAt)),
            valuesChanged: true,
          });
          continue;
        }
        const current = byId.get(item.id);
        if (!current || removedIds.has(item.id)) continue; // 그사이 지워진 세트는 건너뛴다
        const values = normalizeSetValues(valuesOf(item));
        const valuesChanged = SET_VALUE_FIELDS.some((key) => values[key] !== current[key]);
        rows.push({ next: { ...current, ...values }, valuesChanged });
      }
      for (const set of stored.sort((a, b) => a.setOrder - b.setOrder)) {
        if (!draftIds.has(set.id) && !removedIds.has(set.id))
          rows.push({ next: set, valuesChanged: false });
      }
      if (rows.length === 0) throw new RangeError('지난 세션에는 세트가 1개 이상 있어야 한다');

      for (const row of rows) if (row.valuesChanged) await validateSet(db, row.next);

      const shift = Date.parse(startedAt) - Date.parse(session.startedAt);
      const timesChanged = startedAt !== session.startedAt || endedAt !== session.endedAt;
      const blocks = groupByExercise(rows.map((row) => row.next));
      const written: WorkoutSet[] = [];
      blocks.forEach((block, exerciseOrder) => {
        block.forEach((set, setOrder) => {
          const original = byId.get(set.id);
          let { completedAt } = set;
          if (original && timesChanged && completedAt !== null) {
            completedAt = clampIso(shiftIso(completedAt, shift), startedAt, endedAt);
          }
          const next = { ...set, exerciseOrder, setOrder, completedAt };
          if (!original || !sameSet(original, next)) written.push({ ...next, updatedAt: at });
        });
      });

      const removed = stored
        .filter((set) => removedIds.has(set.id))
        .map((set) => softDeleted(set, at));
      if (removed.length > 0 || written.length > 0)
        await db.workoutSets.bulkPut([...removed, ...written]);

      if (!timesChanged) return session;
      const updated: WorkoutSession = { ...session, startedAt, endedAt, updatedAt: at };
      await db.workoutSessions.put(updated);
      return updated;
    });
  }

  remove(sessionId: UUID): Promise<WorkoutSession> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      const session = await requireCompleted(db, sessionId);
      return this.deleteSession(session, await aliveSets(db, sessionId), this.sessions.now());
    });
  }

  getDetail(sessionId: UUID, options: QueryOptions = {}): Promise<SessionDetail | undefined> {
    const { db } = this;
    return db.transaction('r', [db.workoutSessions, db.workoutSets, db.exercises], async () => {
      const session = await this.sessions.getById(sessionId, options);
      if (!session) return undefined;
      const sets = (
        await db.workoutSets
          .where('sessionId')
          .equals(sessionId)
          .filter((set) => set.deletedAt === session.deletedAt)
          .toArray()
      ).sort((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder);
      const exerciseIds = [...new Set(sets.map((set) => set.exerciseId))];
      const exercises = (await db.exercises.bulkGet(exerciseIds)).filter(
        (exercise): exercise is Exercise => exercise !== undefined,
      );
      return { session, sets, exercises };
    });
  }

  /** 살아 있는 진행 중 세션, `startedAt` 최신순(같으면 id 내림차순) */
  private async listInProgress(): Promise<WorkoutSession[]> {
    const sessions = await this.db.workoutSessions
      .where('status')
      .equals('IN_PROGRESS')
      .filter(isAlive)
      .toArray();
    return sessions.sort((a, b) =>
      a.startedAt !== b.startedAt ? (a.startedAt < b.startedAt ? 1 : -1) : a.id < b.id ? 1 : -1,
    );
  }

  /** 세션과 세트를 같은 `deletedAt`으로 지운다. `status`는 남긴다(T1 7.1절). */
  private async deleteSession(
    session: WorkoutSession,
    sets: readonly WorkoutSet[],
    at: IsoDateTime,
  ): Promise<WorkoutSession> {
    const deleted: WorkoutSession = { ...softDeleted(session, at), restTimerEndsAt: null };
    await this.db.workoutSessions.put(deleted);
    await this.db.workoutSets.bulkPut(sets.map((set) => softDeleted(set, at)));
    return deleted;
  }
}

type SetValues = Pick<WorkoutSet, 'weight' | 'reps' | 'durationSec'>;

/** 살아 있는 `COMPLETED` 세션을 읽는다. 아니면 `SessionNotEditableError` (T6 5.3.3절 1번) */
async function requireCompleted(db: FitnessDb, sessionId: UUID): Promise<WorkoutSession> {
  const session = await db.workoutSessions.get(sessionId);
  if (!isAlive(session) || session.status !== 'COMPLETED') throw new SessionNotEditableError();
  return session;
}

function valuesOf(
  item: CompletedSetDraft,
): Pick<WorkoutSet, 'weight' | 'reps' | 'durationSec' | 'rpe'> {
  return { weight: item.weight, reps: item.reps, durationSec: item.durationSec, rpe: item.rpe };
}

/** 수정 모드에서 추가한 세트: 완료 상태, `completedAt=endedAt` (T1 7.1절, T6 5.3.3절 4번) */
function addedSet(
  sessionId: UUID,
  item: CompletedSetDraft,
  endedAt: IsoDateTime,
): NewEntity<WorkoutSet> {
  const values = normalizeSetValues(valuesOf(item));
  return {
    sessionId,
    exerciseId: item.exerciseId,
    exerciseOrder: 0,
    setOrder: 0,
    setType: 'NORMAL',
    weight: values.weight ?? null,
    reps: values.reps ?? null,
    durationSec: values.durationSec ?? null,
    rpe: values.rpe ?? null,
    isCompleted: true,
    completedAt: endedAt,
  };
}

/** 처음 나온 순서대로 운동 블록을 묶는다. 블록 안 순서는 넘긴 순서다 */
function groupByExercise(sets: readonly WorkoutSet[]): WorkoutSet[][] {
  const blocks = new Map<UUID, WorkoutSet[]>();
  for (const set of sets) {
    const block = blocks.get(set.exerciseId);
    if (block) block.push(set);
    else blocks.set(set.exerciseId, [set]);
  }
  return [...blocks.values()];
}

function shiftIso(at: IsoDateTime, ms: number): IsoDateTime {
  return ms === 0 ? at : new Date(Date.parse(at) + ms).toISOString();
}

/** UTC ISO 문자열은 문자열 순서가 시각 순서와 같다 */
function clampIso(at: IsoDateTime, min: IsoDateTime, max: IsoDateTime): IsoDateTime {
  return at < min ? min : at > max ? max : at;
}

function sameSet(a: WorkoutSet, b: WorkoutSet): boolean {
  return (
    a.exerciseOrder === b.exerciseOrder &&
    a.setOrder === b.setOrder &&
    a.completedAt === b.completedAt &&
    SET_VALUE_FIELDS.every((key) => a[key] === b[key])
  );
}

function newSet(
  sessionId: UUID,
  exerciseId: UUID,
  exerciseOrder: number,
  setOrder: number,
  values: SetValues,
): NewEntity<WorkoutSet> {
  return {
    sessionId,
    exerciseId,
    exerciseOrder,
    setOrder,
    setType: 'NORMAL',
    ...values,
    rpe: null,
    isCompleted: false,
    completedAt: null,
  };
}

/** 미리 채우기 값 (T1 4.2절). 세트 범위에 맞지 않는 목표값은 빈 칸으로 둔다(T6 4.1.3절). */
function prefillValues(item: RoutineExercise, exercise: Exercise): SetValues {
  const valid = <K extends keyof SetValues>(key: K, value: number | null): number | null =>
    value !== null && shape[key].safeParse(value).success ? value : null;
  switch (exercise.trackingType) {
    case 'WEIGHT_REPS':
      return {
        weight: valid('weight', item.targetWeight),
        reps: valid('reps', item.targetReps),
        durationSec: null,
      };
    case 'REPS_ONLY':
      return { weight: null, reps: valid('reps', item.targetReps), durationSec: null };
    case 'DURATION':
      return { weight: null, reps: null, durationSec: valid('durationSec', item.targetDurationSec) };
  }
}

/** 범위 밖 `targetSets`(가져오기 등)는 기본값으로 대신한다. */
function targetSetCount(item: RoutineExercise): number {
  const { min, max } = RANGES.targetSets;
  const count = item.targetSets;
  return Number.isInteger(count) && count >= min && count <= max
    ? count
    : DEFAULT_ROUTINE_EXERCISE_TARGETS.targetSets;
}
