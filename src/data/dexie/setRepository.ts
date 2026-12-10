// 세트 저장소 (T1 2.6·3.3·4.1·4.4절, T6 4.3·4.4·4.5절)
import Dexie, { type Table } from 'dexie';
import { DEFAULT_SETTINGS, RANGES, SETTINGS_ID } from '../../domain/constants';
import { SetNotFoundError } from '../../domain/errors';
import type { UUID, WorkoutSession, WorkoutSet } from '../../domain/types';
import { isAlive } from '../repositories/common';
import type { PreviousRecord, SetRepository, SetValuesPatch } from '../repositories/setRepository';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';
import { aliveSets, renumberSession, requireInProgress, softDeleted } from './sessionSets';
import { normalizeSetValues as normalize, validateSet } from './setValidation';

export class DexieSetRepository implements SetRepository {
  private readonly db: FitnessDb;
  private readonly store: EntityStore<WorkoutSet>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.store = new EntityStore(db.workoutSets, deps);
  }

  addSet(sessionId: UUID, exerciseId: UUID): Promise<WorkoutSet> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      await requireInProgress(db, sessionId);
      const sets = await aliveSets(db, sessionId);
      const block = sets.filter((set) => set.exerciseId === exerciseId);
      const last = block.reduce<WorkoutSet | undefined>(
        (max, set) => (!max || set.setOrder > max.setOrder ? set : max),
        undefined,
      );
      const created = this.store.build({
        sessionId,
        exerciseId,
        exerciseOrder: last
          ? last.exerciseOrder
          : Math.max(-1, ...sets.map((set) => set.exerciseOrder)) + 1,
        setOrder: last ? last.setOrder + 1 : 0,
        setType: 'NORMAL',
        weight: last?.weight ?? null,
        reps: last?.reps ?? null,
        durationSec: last?.durationSec ?? null,
        rpe: null,
        isCompleted: false,
        completedAt: null,
      });
      await db.workoutSets.add(created);
      return created;
    });
  }

  update(setId: UUID, patch: SetValuesPatch): Promise<WorkoutSet> {
    return this.write(setId, async (set) => {
      const next = this.store.applyChanges(set, normalize(patch));
      await validateSet(this.db, next);
      return next;
    });
  }

  complete(setId: UUID, values: SetValuesPatch = {}, restSec: number | null = null): Promise<WorkoutSet> {
    const { db } = this;
    return this.write(
      setId,
      async (set, session) => {
        const at = this.store.now();
        const next: WorkoutSet = {
          ...this.store.applyChanges(set, normalize(values)),
          isCompleted: true,
          completedAt: at,
          updatedAt: at,
        };
        await validateSet(this.db, next);
        const seconds = await this.restSeconds(restSec);
        const restTimerEndsAt = new Date(Date.parse(at) + seconds * 1000).toISOString();
        await db.workoutSessions.put({ ...session, restTimerEndsAt, updatedAt: at });
        return next;
      },
      [db.settings],
    );
  }

  uncomplete(setId: UUID): Promise<WorkoutSet> {
    return this.write(setId, async (set) => ({
      ...this.store.applyChanges(set, {}),
      isCompleted: false,
      completedAt: null,
    }));
  }

  remove(setId: UUID): Promise<WorkoutSet> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      const set = await this.requireAliveSet(setId);
      await requireInProgress(db, set.sessionId);
      const deleted = softDeleted(set, this.store.now());
      await db.workoutSets.put(deleted);
      await renumberSession(db, set.sessionId, deleted.deletedAt!);
      return deleted;
    });
  }

  restore(setId: UUID): Promise<WorkoutSet> {
    const { db } = this;
    return db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      const set = await db.workoutSets.get(setId);
      if (!set) throw new SetNotFoundError();
      await requireInProgress(db, set.sessionId);
      if (set.deletedAt === null) return set;

      // 블록이 남아 있으면 그 블록의 지금 자리로, 없으면 블록째 원래 자리로 넣는다.
      const block = (await aliveSets(db, set.sessionId)).find((s) => s.exerciseId === set.exerciseId);
      const at = this.store.now();
      const revived: WorkoutSet = {
        ...set,
        deletedAt: null,
        updatedAt: at,
        exerciseOrder: block ? block.exerciseOrder : set.exerciseOrder - 0.5,
        setOrder: set.setOrder - 0.5,
      };
      const written = await renumberSession(db, set.sessionId, at, [revived]);
      return written.find((s) => s.id === setId)!;
    });
  }

  getPrevious(exerciseId: UUID, currentSessionId: UUID | null): Promise<PreviousRecord | null> {
    const { db } = this;
    return db.transaction('r', [db.workoutSets, db.workoutSessions], async () => {
      // T1 3.3절: 완료 세트만 들어 있는 복합 인덱스를 completedAt 역순으로 읽는다.
      const latest = await db.workoutSets
        .where('[exerciseId+completedAt]')
        .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
        .reverse()
        .filter((set) => set.deletedAt === null && set.sessionId !== currentSessionId)
        .first();
      if (!latest) return null;
      const session = await db.workoutSessions.get(latest.sessionId);
      if (!session) return null;
      const sets = await db.workoutSets
        .where('sessionId')
        .equals(latest.sessionId)
        .filter((set) => isAlive(set) && set.isCompleted && set.exerciseId === exerciseId)
        .sortBy('setOrder');
      return { session, sets };
    });
  }

  listBySessions(sessionIds: readonly UUID[]): Promise<WorkoutSet[]> {
    if (sessionIds.length === 0) return Promise.resolve([]);
    return this.db.workoutSets.where('sessionId').anyOf([...sessionIds]).filter(isAlive).toArray();
  }

  listCompletedByExercise(exerciseId: UUID): Promise<WorkoutSet[]> {
    // 완료 세트만 completedAt이 있어 복합 인덱스에 들어간다(T1 3.3절).
    return this.db.workoutSets
      .where('[exerciseId+completedAt]')
      .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
      .reverse()
      .filter((set) => isAlive(set) && set.isCompleted)
      .toArray();
  }

  /**
   * 살아 있는 세트를 읽어 진행 중 세션인지 확인하고, `change`가 만든 값을 저장한다.
   * `extraTables`는 `change`가 더 읽는 테이블이다.
   */
  private write(
    setId: UUID,
    change: (set: WorkoutSet, session: WorkoutSession) => Promise<WorkoutSet>,
    extraTables: Table[] = [],
  ): Promise<WorkoutSet> {
    const { db } = this;
    return db.transaction(
      'rw',
      [db.workoutSessions, db.workoutSets, db.exercises, ...extraTables],
      async () => {
        const set = await this.requireAliveSet(setId);
        const session = await requireInProgress(db, set.sessionId);
        const next = await change(set, session);
        await db.workoutSets.put(next);
        return next;
      },
    );
  }

  private async requireAliveSet(setId: UUID): Promise<WorkoutSet> {
    const set = await this.db.workoutSets.get(setId);
    if (!isAlive(set)) throw new SetNotFoundError();
    return set;
  }

  /** `restSec`가 범위 안이면 그 값, 아니면 `Settings.defaultRestSec` (T6 4.4.5절) */
  private async restSeconds(restSec: number | null): Promise<number> {
    const { min, max } = RANGES.restSec;
    if (restSec !== null && Number.isInteger(restSec) && restSec >= min && restSec <= max) {
      return restSec;
    }
    const settings = await this.db.settings.get(SETTINGS_ID);
    return settings?.defaultRestSec ?? DEFAULT_SETTINGS.defaultRestSec;
  }
}
