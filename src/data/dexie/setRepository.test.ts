import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SETTINGS_ID } from '../../domain/constants';
import { SessionNotInProgressError, SetNotFoundError, SetValidationError } from '../../domain/errors';
import type { Exercise, UUID, WorkoutSet } from '../../domain/types';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import type { SetValuesPatch } from '../repositories/setRepository';
import type { FitnessDb } from './db';
import { DexieSessionRepository } from './sessionRepository';
import { DexieSetRepository } from './setRepository';

const SEED_AT = '2026-10-01T00:00:00.000Z';
const BENCH_ID = '0192a000-0000-7000-8000-000000000001';
const PULLUP_ID = '0192a000-0000-7000-8000-000000000028';
const PLANK_ID = '0192a000-0000-7000-8000-000000000050';

function exercise(id: UUID, fields: Partial<Exercise>): Exercise {
  return {
    id,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
    deletedAt: null,
    name: '',
    primaryMuscle: 'CHEST',
    secondaryMuscles: [],
    equipment: 'BARBELL',
    trackingType: 'WEIGHT_REPS',
    isCustom: false,
    ...fields,
  };
}

const EXERCISES = [
  exercise(BENCH_ID, { name: '바벨 벤치프레스' }),
  exercise(PULLUP_ID, { name: '풀업', trackingType: 'REPS_ONLY' }),
  exercise(PLANK_ID, { name: '플랭크', trackingType: 'DURATION' }),
];

describe('DexieSetRepository (T1 2.6·3.3·4.1·4.4절, T6 4.3~4.5절)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let sessions: DexieSessionRepository;
  let repo: DexieSetRepository;

  beforeEach(async () => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    sessions = new DexieSessionRepository(db, { clock });
    repo = new DexieSetRepository(db, { clock });
    await db.exercises.bulkAdd(EXERCISES);
  });

  afterEach(() => {
    env.close();
  });

  /** 빈 세션을 시작하고 운동을 추가한 뒤 운동별 첫 세트를 돌려준다. */
  async function startWith(...exerciseIds: UUID[]): Promise<{ sessionId: UUID; first: WorkoutSet[] }> {
    const session = await sessions.start({ routineId: null });
    const { sets } = await sessions.addExercises(session.id, exerciseIds);
    return { sessionId: session.id, first: sets };
  }

  const blockSets = (sessionId: UUID, exerciseId: UUID) =>
    db.workoutSets
      .where('sessionId')
      .equals(sessionId)
      .filter((s) => s.deletedAt === null && s.exerciseId === exerciseId)
      .sortBy('setOrder');

  describe('addSet', () => {
    it('블록 마지막 세트의 값을 복사한 미완료 세트를 setOrder + 1로 만든다 (T6 4.3.5절)', async () => {
      const { sessionId, first } = await startWith(BENCH_ID, PULLUP_ID);
      await repo.complete(first[0]!.id, { weight: 62.5, reps: 8 });

      const added = await repo.addSet(sessionId, BENCH_ID);

      expect(added).toMatchObject({
        exerciseId: BENCH_ID,
        exerciseOrder: 0,
        setOrder: 1,
        weight: 62.5,
        reps: 8,
        durationSec: null,
        rpe: null,
        isCompleted: false,
        completedAt: null,
      });
      expect(await db.workoutSets.get(added.id)).toEqual(added);
    });

    it('블록이 없으면 마지막 블록 뒤에 빈 세트로 만든다', async () => {
      const { sessionId } = await startWith(BENCH_ID);

      const added = await repo.addSet(sessionId, PLANK_ID);

      expect(added).toMatchObject({ exerciseOrder: 1, setOrder: 0, weight: null, reps: null, durationSec: null });
    });
  });

  describe('update', () => {
    it('reps=0은 null로 저장한다 (T1 2.6절 빈 입력값 정책)', async () => {
      const { first } = await startWith(BENCH_ID);
      await repo.update(first[0]!.id, { weight: 60, reps: 10 });

      const updated = await repo.update(first[0]!.id, { reps: 0 });

      expect(updated).toMatchObject({ weight: 60, reps: null });
      expect((await db.workoutSets.get(first[0]!.id))?.reps).toBeNull();
    });

    it('durationSec=0은 null로, weight=0은 0으로 저장한다', async () => {
      const { first } = await startWith(PLANK_ID, BENCH_ID);

      expect((await repo.update(first[0]!.id, { durationSec: 0 })).durationSec).toBeNull();
      expect((await repo.update(first[1]!.id, { weight: 0 })).weight).toBe(0);
    });

    it('기록 유형 밖 필드나 범위 밖 값은 SetValidationError로 거부한다', async () => {
      const { first } = await startWith(PULLUP_ID, BENCH_ID);

      await expect(repo.update(first[0]!.id, { weight: 20 })).rejects.toBeInstanceOf(SetValidationError);
      await expect(repo.update(first[1]!.id, { weight: 1000.5 })).rejects.toBeInstanceOf(SetValidationError);
      await expect(repo.update(first[1]!.id, { reps: 1001 })).rejects.toBeInstanceOf(SetValidationError);
      await expect(repo.update(first[1]!.id, { rpe: 8.3 })).rejects.toBeInstanceOf(SetValidationError);
      expect(await db.workoutSets.get(first[0]!.id)).toEqual(first[0]);
    });

    it('RPE는 6~10 사이 0.5 단위만 저장하고 완료 여부는 바꾸지 않는다 (T6 5.1절)', async () => {
      const { first } = await startWith(BENCH_ID);
      const done = await repo.complete(first[0]!.id, { weight: 60, reps: 10 });

      for (const rpe of [5.5, 10.5, 8.3]) {
        await expect(repo.update(done.id, { rpe })).rejects.toBeInstanceOf(SetValidationError);
      }
      expect((await db.workoutSets.get(done.id))?.rpe).toBeNull();

      const updated = await repo.update(done.id, { rpe: 8.5 });
      expect(updated).toMatchObject({ rpe: 8.5, isCompleted: true, completedAt: done.completedAt });
      expect((await repo.update(done.id, { rpe: null })).rpe).toBeNull();
    });

    it('완료한 세트의 필수 값을 비우면 거부하고 completedAt은 바꾸지 않는다 (T6 4.3.2절)', async () => {
      const { first } = await startWith(BENCH_ID);
      const done = await repo.complete(first[0]!.id, { weight: 60, reps: 10 });
      clock.advance(5000);

      const error = await repo.update(done.id, { reps: 0 }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(SetValidationError);
      expect((error as SetValidationError).issues.map((i) => i.path)).toEqual(['reps']);

      const changed = await repo.update(done.id, { weight: 62.5 });
      expect(changed).toMatchObject({ weight: 62.5, isCompleted: true, completedAt: done.completedAt });
    });
  });

  describe('complete', () => {
    it('reps가 null인 WEIGHT_REPS 세트는 SetValidationError가 나고 아무것도 저장하지 않는다', async () => {
      const { sessionId, first } = await startWith(BENCH_ID);
      await repo.update(first[0]!.id, { weight: 60 });

      await expect(repo.complete(first[0]!.id)).rejects.toBeInstanceOf(SetValidationError);
      expect(await db.workoutSets.get(first[0]!.id)).toMatchObject({ isCompleted: false, completedAt: null });
      expect((await db.workoutSessions.get(sessionId))?.restTimerEndsAt).toBeNull();
    });

    const cases: { type: string; id: UUID; values: SetValuesPatch; expected: (number | null)[] }[] = [
      { type: 'WEIGHT_REPS', id: BENCH_ID, values: { weight: 62.5, reps: 8 }, expected: [62.5, 8, null] },
      { type: 'REPS_ONLY', id: PULLUP_ID, values: { reps: 12 }, expected: [null, 12, null] },
      { type: 'DURATION', id: PLANK_ID, values: { durationSec: 90 }, expected: [null, null, 90] },
    ];

    it.each(cases)('$type 세트를 완료하면 값과 completedAt을 저장한다 (T6 4.3.5절)', async ({ id, values, expected }) => {
      const { first } = await startWith(id);

      const done = await repo.complete(first[0]!.id, values);

      expect([done.weight, done.reps, done.durationSec]).toEqual(expected);
      expect(done).toMatchObject({ isCompleted: true, completedAt: TEST_NOW });
      expect(await db.workoutSets.get(done.id)).toEqual(done);
    });

    it('세션 restTimerEndsAt은 완료 시각 + defaultRestSec(90초)이다 (T6 4.4.7절)', async () => {
      const { sessionId, first } = await startWith(BENCH_ID);
      clock.set('2026-10-07T10:10:00.000Z');

      const done = await repo.complete(first[0]!.id, { weight: 60, reps: 10 });

      expect(done.completedAt).toBe('2026-10-07T10:10:00.000Z');
      expect((await db.workoutSessions.get(sessionId))?.restTimerEndsAt).toBe('2026-10-07T10:11:30.000Z');
    });

    it('Settings.defaultRestSec를 따르고, 범위 안 restSec가 있으면 그 값을 쓴다 (T6 4.4.5절)', async () => {
      await db.settings.add({
        id: SETTINGS_ID,
        createdAt: SEED_AT,
        updatedAt: SEED_AT,
        deletedAt: null,
        defaultRestSec: 120,
        weightUnit: 'KG',
        weekStartsOn: 1,
      });
      const { sessionId, first } = await startWith(PULLUP_ID, PLANK_ID);
      const timer = async () => (await db.workoutSessions.get(sessionId))?.restTimerEndsAt;

      await repo.complete(first[0]!.id, { reps: 10 });
      expect(await timer()).toBe('2026-10-07T09:02:00.000Z');

      await repo.complete(first[1]!.id, { durationSec: 60 }, 60);
      expect(await timer()).toBe('2026-10-07T09:01:00.000Z');

      await repo.uncomplete(first[1]!.id);
      await repo.complete(first[1]!.id, { durationSec: 60 }, 5);
      expect(await timer()).toBe('2026-10-07T09:02:00.000Z');
    });

    it('완료를 해제하면 isCompleted=false, completedAt=null이고 타이머는 그대로다', async () => {
      const { sessionId, first } = await startWith(PULLUP_ID);
      await repo.complete(first[0]!.id, { reps: 10 });

      const undone = await repo.uncomplete(first[0]!.id);

      expect(undone).toMatchObject({ isCompleted: false, completedAt: null, reps: 10 });
      expect((await db.workoutSessions.get(sessionId))?.restTimerEndsAt).toBe('2026-10-07T09:01:30.000Z');
    });

    it('종료한 세션의 세트는 SessionNotInProgressError', async () => {
      const { sessionId, first } = await startWith(PULLUP_ID);
      await repo.complete(first[0]!.id, { reps: 10 });
      await sessions.finish(sessionId);

      await expect(repo.update(first[0]!.id, { reps: 11 })).rejects.toBeInstanceOf(SessionNotInProgressError);
      await expect(repo.addSet(sessionId, PULLUP_ID)).rejects.toBeInstanceOf(SessionNotInProgressError);
    });
  });

  describe('remove·restore', () => {
    it('지우면 뒤 세트의 setOrder를 당기고, 되돌리면 원래 자리로 돌아온다 (T6 4.3.2절)', async () => {
      const { sessionId, first } = await startWith(BENCH_ID);
      await repo.update(first[0]!.id, { weight: 60, reps: 10 });
      const second = await repo.addSet(sessionId, BENCH_ID);
      const third = await repo.update((await repo.addSet(sessionId, BENCH_ID)).id, { reps: 6 });

      const deleted = await repo.remove(second.id);

      expect(deleted.deletedAt).toBe(TEST_NOW);
      expect((await blockSets(sessionId, BENCH_ID)).map((s) => [s.id, s.setOrder])).toEqual([
        [first[0]!.id, 0],
        [third.id, 1],
      ]);

      const restored = await repo.restore(second.id);

      expect(restored).toMatchObject({ deletedAt: null, setOrder: 1, exerciseOrder: 0 });
      expect((await blockSets(sessionId, BENCH_ID)).map((s) => [s.id, s.setOrder])).toEqual([
        [first[0]!.id, 0],
        [second.id, 1],
        [third.id, 2],
      ]);
    });

    it('블록의 마지막 세트를 지우면 뒤 블록을 당기고, 되돌리면 블록이 원래 자리로 돌아온다', async () => {
      const { sessionId, first } = await startWith(BENCH_ID, PULLUP_ID, PLANK_ID);

      await repo.remove(first[1]!.id);
      expect((await db.workoutSets.get(first[2]!.id))?.exerciseOrder).toBe(1);

      const restored = await repo.restore(first[1]!.id);
      expect(restored).toMatchObject({ exerciseOrder: 1, setOrder: 0 });
      expect((await db.workoutSets.get(first[2]!.id))?.exerciseOrder).toBe(2);
      expect(await blockSets(sessionId, PULLUP_ID)).toHaveLength(1);
    });

    it('삭제된 세트는 바꿀 수 없다', async () => {
      const { first } = await startWith(BENCH_ID);
      await repo.remove(first[0]!.id);

      await expect(repo.update(first[0]!.id, { reps: 5 })).rejects.toBeInstanceOf(SetNotFoundError);
      await expect(repo.remove(first[0]!.id)).rejects.toBeInstanceOf(SetNotFoundError);
    });
  });

  describe('getPrevious', () => {
    /** 벤치프레스 세트를 values 순서대로 완료하고 세션을 종료한다. */
    async function finishedSession(startAt: string, values: { weight: number; reps: number }[]) {
      clock.set(startAt);
      const { sessionId, first } = await startWith(BENCH_ID);
      const ids = [first[0]!.id];
      for (let i = 1; i < values.length; i++) ids.push((await repo.addSet(sessionId, BENCH_ID)).id);
      for (const [i, id] of ids.entries()) {
        clock.advance(60_000);
        await repo.complete(id, values[i]);
      }
      clock.advance(60_000);
      await sessions.finish(sessionId);
      return { sessionId, ids };
    }

    it('현재 세션과 삭제된 세트를 빼고 가장 최근 세션의 완료 세트를 setOrder 순으로 돌려준다 (T6 4.5.6절)', async () => {
      await finishedSession('2026-10-03T09:00:00.000Z', [{ weight: 50, reps: 10 }]);
      const recent = await finishedSession('2026-10-05T09:00:00.000Z', [
        { weight: 60, reps: 10 },
        { weight: 60, reps: 8 },
        { weight: 57.5, reps: 8 },
      ]);
      // 최근 세션의 첫 세트를 가장 늦게 완료한 것처럼 바꿔 completedAt 순서와 setOrder 순서를 다르게 한다.
      await db.workoutSets.update(recent.ids[0]!, { completedAt: '2026-10-05T10:00:00.000Z' });

      clock.set('2026-10-07T09:00:00.000Z');
      const { sessionId: currentId, first } = await startWith(BENCH_ID);
      clock.advance(60_000);
      await repo.complete(first[0]!.id, { weight: 100, reps: 5 });

      const previous = await repo.getPrevious(BENCH_ID, currentId);

      expect(previous?.session.id).toBe(recent.sessionId);
      expect(previous?.sets.map((s) => [s.setOrder, s.weight, s.reps])).toEqual([
        [0, 60, 10],
        [1, 60, 8],
        [2, 57.5, 8],
      ]);
    });

    it('삭제한 세트와 세션은 빠진다 (T6 4.5.6절)', async () => {
      const older = await finishedSession('2026-09-26T09:00:00.000Z', [{ weight: 50, reps: 10 }]);
      const newer = await finishedSession('2026-09-29T09:00:00.000Z', [{ weight: 60, reps: 10 }]);
      const at = '2026-10-07T00:00:00.000Z';
      await db.workoutSessions.update(newer.sessionId, { deletedAt: at });
      await db.workoutSets.update(newer.ids[0]!, { deletedAt: at });

      const previous = await repo.getPrevious(BENCH_ID, null);

      expect(previous?.session.id).toBe(older.sessionId);
      expect(previous?.sets.map((s) => s.weight)).toEqual([50]);
    });

    it('완료한 적이 없으면 null', async () => {
      const { sessionId } = await startWith(BENCH_ID);

      expect(await repo.getPrevious(BENCH_ID, sessionId)).toBeNull();
    });
  });
});
