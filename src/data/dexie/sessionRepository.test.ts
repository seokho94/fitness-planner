import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RoutineNotFoundError,
  SessionAlreadyInProgressError,
  SessionNotEditableError,
  SessionNotFoundError,
  SessionNotInProgressError,
  SetValidationError,
} from '../../domain/errors';
import type {
  Exercise,
  Routine,
  RoutineExercise,
  UUID,
  WorkoutSession,
  WorkoutSet,
} from '../../domain/types';
import type { CompletedSessionDraft } from '../repositories/sessionRepository';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import type { FitnessDb } from './db';
import { DexieSessionRepository } from './sessionRepository';
import { DexieSetRepository } from './setRepository';

const SEED_AT = '2026-10-01T00:00:00.000Z';
const BENCH_ID = '0192a000-0000-7000-8000-000000000001';
const PULLUP_ID = '0192a000-0000-7000-8000-000000000028';
const PLANK_ID = '0192a000-0000-7000-8000-000000000050';
const SQUAT_ID = '0192a000-0000-7000-8000-000000000060';
const DELETED_ID = '0192a000-0000-7000-8000-000000000099';
const ROUTINE_ID = '0192b000-0000-7000-8000-000000000001';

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
  exercise(SQUAT_ID, { name: '바벨 스쿼트', primaryMuscle: 'QUADRICEPS' }),
  exercise(DELETED_ID, { name: '내 케이블 로우', isCustom: true, deletedAt: SEED_AT }),
];

const ROUTINE: Routine = {
  id: ROUTINE_ID,
  createdAt: SEED_AT,
  updatedAt: SEED_AT,
  deletedAt: null,
  name: '상체 A',
  note: '',
};

let itemSeq = 0;
function item(exerciseId: UUID, fields: Partial<RoutineExercise>): RoutineExercise {
  itemSeq++;
  return {
    id: `0192c000-0000-7000-8000-${String(itemSeq).padStart(12, '0')}`,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
    deletedAt: null,
    routineId: ROUTINE_ID,
    exerciseId,
    orderIndex: 0,
    targetSets: 3,
    targetReps: 10,
    targetWeight: null,
    targetDurationSec: null,
    restSec: null,
    ...fields,
  };
}

function session(id: UUID, fields: Partial<WorkoutSession>): WorkoutSession {
  return {
    id,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
    deletedAt: null,
    routineId: null,
    status: 'IN_PROGRESS',
    startedAt: SEED_AT,
    endedAt: null,
    note: '',
    restTimerEndsAt: null,
    ...fields,
  };
}

describe('DexieSessionRepository (T1 7장, T6 4.1·4.2·4.6·4.7·6장)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let repo: DexieSessionRepository;
  let sets: DexieSetRepository;

  beforeEach(async () => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    repo = new DexieSessionRepository(db, { clock });
    sets = new DexieSetRepository(db, { clock });
    await db.exercises.bulkAdd(EXERCISES);
    await db.routines.add(ROUTINE);
  });

  afterEach(() => {
    env.close();
  });

  const orderedSets = (sessionId: UUID) =>
    db.workoutSets
      .where('sessionId')
      .equals(sessionId)
      .filter((s) => s.deletedAt === null)
      .toArray()
      .then((list) => list.sort((a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder));

  describe('start', () => {
    it('빈 세션은 IN_PROGRESS로 만들고 세트는 만들지 않는다 (T6 4.2.5절)', async () => {
      const started = await repo.start({ routineId: null });

      expect(started).toMatchObject({
        routineId: null,
        status: 'IN_PROGRESS',
        startedAt: TEST_NOW,
        endedAt: null,
        note: '',
        restTimerEndsAt: null,
        deletedAt: null,
      });
      expect(await db.workoutSessions.get(started.id)).toEqual(started);
      expect(await db.workoutSets.count()).toBe(0);
    });

    it('진행 중 세션이 있으면 SessionAlreadyInProgressError가 나고 아무것도 만들지 않는다', async () => {
      await repo.start({ routineId: null });

      await expect(repo.start({ routineId: ROUTINE_ID })).rejects.toBeInstanceOf(
        SessionAlreadyInProgressError,
      );
      expect(await db.workoutSessions.count()).toBe(1);
      expect(await db.workoutSets.count()).toBe(0);
    });

    it('삭제된 진행 중 세션은 막지 않는다', async () => {
      const first = await repo.start({ routineId: null });
      await repo.cancel(first.id);

      await expect(repo.start({ routineId: null })).resolves.toMatchObject({ status: 'IN_PROGRESS' });
    });

    it('루틴 기반이면 targetSets 수만큼 세트를 T1 4.2절대로 미리 채운다 (T6 4.1.5절)', async () => {
      await db.routineExercises.bulkAdd([
        item(BENCH_ID, { orderIndex: 0, targetSets: 3, targetReps: 10, targetWeight: 60 }),
        item(PULLUP_ID, { orderIndex: 1, targetSets: 2, targetReps: 10 }),
        item(PLANK_ID, { orderIndex: 2, targetSets: 1, targetReps: null, targetDurationSec: 60 }),
      ]);

      const started = await repo.start({ routineId: ROUTINE_ID });

      expect(started.routineId).toBe(ROUTINE_ID);
      const list = await orderedSets(started.id);
      expect(list).toHaveLength(6);
      expect(
        list.map((s) => [s.exerciseId, s.exerciseOrder, s.setOrder, s.weight, s.reps, s.durationSec]),
      ).toEqual([
        [BENCH_ID, 0, 0, 60, 10, null],
        [BENCH_ID, 0, 1, 60, 10, null],
        [BENCH_ID, 0, 2, 60, 10, null],
        [PULLUP_ID, 1, 0, null, 10, null],
        [PULLUP_ID, 1, 1, null, 10, null],
        [PLANK_ID, 2, 0, null, null, 60],
      ]);
      for (const s of list) {
        expect(s).toMatchObject({
          sessionId: started.id,
          setType: 'NORMAL',
          rpe: null,
          isCompleted: false,
          completedAt: null,
          createdAt: TEST_NOW,
        });
      }
    });

    it('orderIndex에 빈 번호가 있어도 exerciseOrder는 0부터 연속이고 삭제된 항목은 빠진다', async () => {
      await db.routineExercises.bulkAdd([
        item(SQUAT_ID, { orderIndex: 5, targetSets: 1, targetReps: 8 }),
        item(BENCH_ID, { orderIndex: 2, targetSets: 1, targetReps: 8 }),
        item(PULLUP_ID, { orderIndex: 3, targetSets: 1, deletedAt: SEED_AT }),
      ]);

      const started = await repo.start({ routineId: ROUTINE_ID });

      const list = await orderedSets(started.id);
      expect(list.map((s) => [s.exerciseId, s.exerciseOrder])).toEqual([
        [BENCH_ID, 0],
        [SQUAT_ID, 1],
      ]);
    });

    it('목표 중량이 없거나 규칙 밖인 값은 빈 칸으로 둔다 (T6 4.1.3절)', async () => {
      await db.routineExercises.bulkAdd([
        item(SQUAT_ID, { orderIndex: 0, targetSets: 1, targetReps: 8, targetWeight: null }),
        item(BENCH_ID, { orderIndex: 1, targetSets: 1, targetReps: 0, targetWeight: 2000 }),
        item(PULLUP_ID, { orderIndex: 2, targetSets: 1, targetReps: 10, targetWeight: 20 }),
      ]);

      const started = await repo.start({ routineId: ROUTINE_ID });

      const list = await orderedSets(started.id);
      expect(list.map((s) => [s.weight, s.reps, s.durationSec])).toEqual([
        [null, 8, null],
        [null, null, null],
        [null, 10, null],
      ]);
    });

    it('루틴이 없거나 삭제됐으면 RoutineNotFoundError', async () => {
      await db.routines.put({ ...ROUTINE, deletedAt: SEED_AT });

      await expect(repo.start({ routineId: ROUTINE_ID })).rejects.toBeInstanceOf(RoutineNotFoundError);
      expect(await db.workoutSessions.count()).toBe(0);
    });
  });

  describe('getInProgress', () => {
    it('진행 중 세션이 없으면 null', async () => {
      await db.workoutSessions.add(
        session('0192d000-0000-7000-8000-000000000001', { status: 'COMPLETED', endedAt: SEED_AT }),
      );

      expect(await repo.getInProgress()).toBeNull();
    });

    it('2개 이상이면 startedAt 최신 1개와 나머지 목록을 돌려준다 (T6 4.7.5절)', async () => {
      const a = session('0192d000-0000-7000-8000-00000000000a', { startedAt: '2026-10-05T09:00:00.000Z' });
      const b = session('0192d000-0000-7000-8000-00000000000b', { startedAt: '2026-10-06T09:00:00.000Z' });
      const c = session('0192d000-0000-7000-8000-00000000000c', { startedAt: '2026-10-04T09:00:00.000Z' });
      const deleted = session('0192d000-0000-7000-8000-00000000000d', {
        startedAt: '2026-10-07T08:00:00.000Z',
        deletedAt: SEED_AT,
      });
      await db.workoutSessions.bulkAdd([a, b, c, deleted]);

      const result = await repo.getInProgress();

      expect(result?.session.id).toBe(b.id);
      expect(result?.others.map((s) => s.id)).toEqual([a.id, c.id]);
    });
  });

  describe('addExercises·removeExercise', () => {
    it('선택 순서대로 exerciseOrder를 이어 매기고 운동마다 빈 세트 1개를 만든다 (T6 4.2.5절)', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID]);

      const result = await repo.addExercises(started.id, [PULLUP_ID, BENCH_ID, PULLUP_ID, DELETED_ID, PLANK_ID]);

      expect(result.skippedExerciseIds).toEqual([BENCH_ID, PULLUP_ID, DELETED_ID]);
      expect(result.sets.map((s) => [s.exerciseId, s.exerciseOrder, s.setOrder])).toEqual([
        [PULLUP_ID, 1, 0],
        [PLANK_ID, 2, 0],
      ]);
      expect(result.sets[0]).toMatchObject({ weight: null, reps: null, durationSec: null, isCompleted: false });
      expect(await orderedSets(started.id)).toHaveLength(3);
    });

    it('운동을 지우면 뒤 블록을 당기고, 되돌리면 원래 자리로 돌아온다 (T6 4.2.2절)', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID, PULLUP_ID, PLANK_ID]);
      await sets.addSet(started.id, PULLUP_ID);
      clock.advance(1000);

      const removed = await repo.removeExercise(started.id, PULLUP_ID);

      expect(removed.setIds).toHaveLength(2);
      const deleted = await db.workoutSets.bulkGet(removed.setIds);
      expect(deleted.every((s) => s?.deletedAt === removed.deletedAt)).toBe(true);
      expect((await orderedSets(started.id)).map((s) => [s.exerciseId, s.exerciseOrder])).toEqual([
        [BENCH_ID, 0],
        [PLANK_ID, 1],
      ]);

      clock.advance(1000);
      const revived = await repo.restoreExercise(removed);

      expect(revived.map((s) => [s.exerciseOrder, s.setOrder, s.deletedAt])).toEqual([
        [1, 0, null],
        [1, 1, null],
      ]);
      expect((await orderedSets(started.id)).map((s) => [s.exerciseId, s.exerciseOrder])).toEqual([
        [BENCH_ID, 0],
        [PULLUP_ID, 1],
        [PULLUP_ID, 1],
        [PLANK_ID, 2],
      ]);
    });

    it('그사이 같은 운동을 다시 추가했으면 되살리지 않는다', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID]);
      const removed = await repo.removeExercise(started.id, BENCH_ID);
      await repo.addExercises(started.id, [BENCH_ID]);

      expect(await repo.restoreExercise(removed)).toEqual([]);
      expect(await orderedSets(started.id)).toHaveLength(1);
    });

    it('진행 중이 아닌 세션에는 운동을 추가할 수 없다', async () => {
      const started = await repo.start({ routineId: null });
      await repo.cancel(started.id);

      await expect(repo.addExercises(started.id, [BENCH_ID])).rejects.toBeInstanceOf(
        SessionNotInProgressError,
      );
    });
  });

  describe('setRestTimer', () => {
    it('종료 예정 시각을 저장하고 null로 지운다', async () => {
      const started = await repo.start({ routineId: null });
      const endsAt = '2026-10-07T09:01:30.000Z';

      expect((await repo.setRestTimer(started.id, endsAt)).restTimerEndsAt).toBe(endsAt);
      expect((await repo.setRestTimer(started.id, null)).restTimerEndsAt).toBeNull();
      expect((await db.workoutSessions.get(started.id))?.restTimerEndsAt).toBeNull();
    });
  });

  describe('finish', () => {
    it('미완료 세트를 soft delete하고 COMPLETED, endedAt, restTimerEndsAt=null로 저장한다 (T6 4.6.7절)', async () => {
      await db.routineExercises.bulkAdd([
        item(BENCH_ID, { orderIndex: 0, targetSets: 2, targetReps: 10, targetWeight: 60 }),
        item(PLANK_ID, { orderIndex: 1, targetSets: 3, targetReps: null, targetDurationSec: 60 }),
      ]);
      const started = await repo.start({ routineId: ROUTINE_ID });
      const [b0, b1, p0, p1, p2] = await orderedSets(started.id);
      await sets.complete(b0!.id);
      await sets.complete(b1!.id);
      await sets.complete(p0!.id);
      await sets.complete(p2!.id);
      clock.set('2026-10-07T09:52:30.000Z');

      const finished = await repo.finish(started.id);

      expect(finished).toMatchObject({
        status: 'COMPLETED',
        endedAt: '2026-10-07T09:52:30.000Z',
        restTimerEndsAt: null,
        deletedAt: null,
      });
      expect(await db.workoutSessions.get(started.id)).toEqual(finished);
      expect(await db.workoutSets.get(p1!.id)).toMatchObject({
        deletedAt: '2026-10-07T09:52:30.000Z',
        isCompleted: false,
      });
      const alive = await orderedSets(started.id);
      expect(alive.every((s) => s.isCompleted)).toBe(true);
      expect(alive.map((s) => [s.exerciseId, s.setOrder])).toEqual([
        [BENCH_ID, 0],
        [BENCH_ID, 1],
        [PLANK_ID, 0],
        [PLANK_ID, 1],
      ]);
    });

    it('완료 세트가 0개면 세션과 세트를 soft delete한다 (T1 7.1절)', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID]);

      const result = await repo.finish(started.id);

      expect(result).toMatchObject({ status: 'IN_PROGRESS', deletedAt: TEST_NOW });
      expect(await orderedSets(started.id)).toHaveLength(0);
      expect(await repo.getInProgress()).toBeNull();
    });

    it('기기 시계가 startedAt보다 이르면 endedAt은 startedAt이다', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [PULLUP_ID]);
      const [s] = await orderedSets(started.id);
      await sets.complete(s!.id, { reps: 10 });
      clock.set('2026-10-07T08:00:00.000Z');

      expect((await repo.finish(started.id)).endedAt).toBe(TEST_NOW);
    });

    it('이미 종료한 세션은 SessionNotInProgressError', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [PULLUP_ID]);
      const [s] = await orderedSets(started.id);
      await sets.complete(s!.id, { reps: 10 });
      await repo.finish(started.id);

      await expect(repo.finish(started.id)).rejects.toBeInstanceOf(SessionNotInProgressError);
      await expect(repo.cancel(started.id)).rejects.toBeInstanceOf(SessionNotInProgressError);
      await expect(repo.setRestTimer(started.id, null)).rejects.toBeInstanceOf(SessionNotInProgressError);
    });
  });

  describe('cancel·restore', () => {
    it('취소하면 세션·세트를 같은 deletedAt으로 지우고, 복원하면 IN_PROGRESS로 되살린다 (T6 4.6.4절)', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID, PULLUP_ID]);
      await repo.setRestTimer(started.id, '2026-10-07T09:01:30.000Z');
      clock.advance(1000);

      const cancelled = await repo.cancel(started.id);

      const at = '2026-10-07T09:00:01.000Z';
      expect(cancelled).toMatchObject({ status: 'IN_PROGRESS', deletedAt: at, restTimerEndsAt: null });
      const all = await db.workoutSets.where('sessionId').equals(started.id).toArray();
      expect(all.every((s) => s.deletedAt === at)).toBe(true);

      clock.advance(1000);
      const restored = await repo.restore(started.id);

      expect(restored).toMatchObject({ status: 'IN_PROGRESS', deletedAt: null, restTimerEndsAt: null });
      expect(await orderedSets(started.id)).toHaveLength(2);
      expect((await repo.getInProgress())?.session.id).toBe(started.id);
    });

    it('세션보다 먼저 따로 지운 세트는 되살리지 않는다', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID, PULLUP_ID]);
      clock.advance(1000);
      await repo.removeExercise(started.id, PULLUP_ID);
      clock.advance(1000);
      await repo.cancel(started.id);

      await repo.restore(started.id);

      expect((await orderedSets(started.id)).map((s) => s.exerciseId)).toEqual([BENCH_ID]);
    });

    it('그사이 다른 세션을 시작했으면 SessionAlreadyInProgressError가 나고 삭제된 채로 둔다 (T1 7.2절)', async () => {
      const first = await repo.start({ routineId: null });
      await repo.cancel(first.id);
      await repo.start({ routineId: null });

      await expect(repo.restore(first.id)).rejects.toBeInstanceOf(SessionAlreadyInProgressError);
      expect((await db.workoutSessions.get(first.id))?.deletedAt).not.toBeNull();
    });

    it('직전 status가 COMPLETED면 진행 중 세션이 있어도 복원한다 (T1 7.1절)', async () => {
      const done = session('0192d000-0000-7000-8000-000000000001', {
        status: 'COMPLETED',
        endedAt: SEED_AT,
        deletedAt: '2026-10-02T00:00:00.000Z',
      });
      await db.workoutSessions.add(done);
      await repo.start({ routineId: null });

      await expect(repo.restore(done.id)).resolves.toMatchObject({ status: 'COMPLETED', deletedAt: null });
    });

    it('없는 세션은 SessionNotFoundError', async () => {
      await expect(repo.restore('0192d000-0000-7000-8000-0000000000ff')).rejects.toBeInstanceOf(
        SessionNotFoundError,
      );
    });
  });

  describe('getDetail', () => {
    it('세션, 순서대로 정렬한 살아 있는 세트, 삭제된 운동을 포함한 운동을 돌려준다', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [SQUAT_ID, BENCH_ID]);
      await sets.addSet(started.id, SQUAT_ID);
      await db.exercises.update(SQUAT_ID, { deletedAt: SEED_AT });

      const detail = await repo.getDetail(started.id);

      expect(detail?.session.id).toBe(started.id);
      expect(detail?.sets.map((s) => [s.exerciseId, s.setOrder])).toEqual([
        [SQUAT_ID, 0],
        [SQUAT_ID, 1],
        [BENCH_ID, 0],
      ]);
      expect(detail?.exercises.map((e) => [e.id, e.deletedAt])).toEqual([
        [SQUAT_ID, SEED_AT],
        [BENCH_ID, null],
      ]);
    });

    it('삭제된 세션은 기본으로 돌려주지 않는다', async () => {
      const started = await repo.start({ routineId: null });
      await repo.addExercises(started.id, [BENCH_ID]);
      await repo.cancel(started.id);

      expect(await repo.getDetail(started.id)).toBeUndefined();
      const detail = await repo.getDetail(started.id, { includeDeleted: true });
      expect(detail?.sets).toHaveLength(1);
    });
  });

  describe('listCompleted', () => {
    it('범위 안 startedAt의 살아 있는 COMPLETED 세션만 startedAt 순서로 돌려준다 (T5 1.2절)', async () => {
      await db.workoutSessions.bulkAdd([
        session('0192d000-0000-7000-8000-000000000011', {
          status: 'COMPLETED',
          startedAt: '2026-10-07T10:00:00.000Z',
        }),
        session('0192d000-0000-7000-8000-000000000012', {
          status: 'COMPLETED',
          startedAt: '2026-10-07T00:00:00.000Z',
        }),
        // 끝 시각은 포함하지 않는다
        session('0192d000-0000-7000-8000-000000000013', {
          status: 'COMPLETED',
          startedAt: '2026-10-08T00:00:00.000Z',
        }),
        session('0192d000-0000-7000-8000-000000000014', { startedAt: '2026-10-07T11:00:00.000Z' }),
        session('0192d000-0000-7000-8000-000000000015', {
          status: 'COMPLETED',
          startedAt: '2026-10-07T12:00:00.000Z',
          deletedAt: SEED_AT,
        }),
      ]);

      const list = await repo.listCompleted({
        from: '2026-10-07T00:00:00.000Z',
        to: '2026-10-08T00:00:00.000Z',
      });

      expect(list.map((s) => s.id)).toEqual([
        '0192d000-0000-7000-8000-000000000012',
        '0192d000-0000-7000-8000-000000000011',
      ]);
    });
  });

  describe('updateCompleted·remove (T6 5.3절)', () => {
    const DONE_ID = '0192d000-0000-7000-8000-000000000101';
    const STARTED = '2026-10-01T10:00:00.000Z';
    const ENDED = '2026-10-01T10:52:30.000Z';
    let setSeq = 0;

    function doneSet(exerciseId: UUID, fields: Partial<WorkoutSet>): WorkoutSet {
      setSeq++;
      return {
        id: `0192e000-0000-7000-8000-${String(setSeq).padStart(12, '0')}`,
        createdAt: SEED_AT,
        updatedAt: SEED_AT,
        deletedAt: null,
        sessionId: DONE_ID,
        exerciseId,
        exerciseOrder: 0,
        setOrder: 0,
        setType: 'NORMAL',
        weight: null,
        reps: null,
        durationSec: null,
        rpe: null,
        isCompleted: true,
        completedAt: '2026-10-01T10:10:00.000Z',
        ...fields,
      };
    }

    let bench1: WorkoutSet;
    let bench2: WorkoutSet;
    let pullup1: WorkoutSet;

    beforeEach(async () => {
      bench1 = doneSet(BENCH_ID, { weight: 60, reps: 10, completedAt: '2026-10-01T10:10:00.000Z' });
      bench2 = doneSet(BENCH_ID, {
        weight: 60,
        reps: 8,
        setOrder: 1,
        completedAt: '2026-10-01T10:30:00.000Z',
      });
      pullup1 = doneSet(PULLUP_ID, {
        reps: 10,
        exerciseOrder: 1,
        completedAt: '2026-10-01T10:45:00.000Z',
      });
      await db.workoutSessions.add(
        session(DONE_ID, { status: 'COMPLETED', startedAt: STARTED, endedAt: ENDED }),
      );
      await db.workoutSets.bulkAdd([bench1, bench2, pullup1]);
    });

    const draftOf = (
      list: WorkoutSet[],
      fields: Partial<CompletedSessionDraft> = {},
    ): CompletedSessionDraft => ({
      startedAt: STARTED,
      endedAt: ENDED,
      sets: list.map((s) => ({
        id: s.id,
        exerciseId: s.exerciseId,
        weight: s.weight,
        reps: s.reps,
        durationSec: s.durationSec,
        rpe: s.rpe,
      })),
      removedSetIds: [],
      ...fields,
    });

    it('세트 중량을 고치면 그 세트만 저장하고 completedAt은 바꾸지 않는다', async () => {
      clock.advance(1000);
      await repo.updateCompleted(DONE_ID, draftOf([{ ...bench1, weight: 62.5 }, bench2, pullup1]));

      expect(await db.workoutSets.get(bench1.id)).toMatchObject({
        weight: 62.5,
        reps: 10,
        isCompleted: true,
        completedAt: bench1.completedAt,
        updatedAt: '2026-10-07T09:00:01.000Z',
      });
      expect((await db.workoutSets.get(bench2.id))?.updatedAt).toBe(SEED_AT);
      expect((await db.workoutSessions.get(DONE_ID))?.updatedAt).toBe(SEED_AT);
    });

    it('추가한 세트는 완료 상태, completedAt=endedAt, setType NORMAL로 블록 끝에 들어간다', async () => {
      const draft = draftOf([bench1, bench2, pullup1]);
      draft.sets.push({ ...draft.sets[2]!, id: null });

      await repo.updateCompleted(DONE_ID, draft);

      const list = await orderedSets(DONE_ID);
      expect(list.map((s) => [s.exerciseId, s.exerciseOrder, s.setOrder, s.reps])).toEqual([
        [BENCH_ID, 0, 0, 10],
        [BENCH_ID, 0, 1, 8],
        [PULLUP_ID, 1, 0, 10],
        [PULLUP_ID, 1, 1, 10],
      ]);
      expect(list[3]).toMatchObject({
        isCompleted: true,
        completedAt: ENDED,
        setType: 'NORMAL',
        rpe: null,
      });
    });

    it('지운 세트는 같은 deletedAt으로 soft delete하고, 블록이 비면 뒤 블록을 당긴다', async () => {
      clock.advance(1000);
      await repo.updateCompleted(
        DONE_ID,
        draftOf([pullup1], { removedSetIds: [bench1.id, bench2.id] }),
      );

      const at = '2026-10-07T09:00:01.000Z';
      expect((await db.workoutSets.get(bench1.id))?.deletedAt).toBe(at);
      expect((await db.workoutSets.get(bench2.id))?.deletedAt).toBe(at);
      expect(
        (await orderedSets(DONE_ID)).map((s) => [s.exerciseId, s.exerciseOrder, s.setOrder]),
      ).toEqual([[PULLUP_ID, 0, 0]]);
    });

    it('블록 중간 세트를 지우면 setOrder를 0부터 다시 매긴다', async () => {
      const bench3 = doneSet(BENCH_ID, { weight: 50, reps: 15, setOrder: 2 });
      await db.workoutSets.add(bench3);

      await repo.updateCompleted(
        DONE_ID,
        draftOf([bench1, bench3, pullup1], { removedSetIds: [bench2.id] }),
      );

      expect((await orderedSets(DONE_ID)).map((s) => [s.id, s.setOrder])).toEqual([
        [bench1.id, 0],
        [bench3.id, 1],
        [pullup1.id, 0],
      ]);
    });

    it('시작을 다른 날로 옮기면 세트 completedAt을 같은 양만큼 옮긴다 (5.3.7절)', async () => {
      const result = await repo.updateCompleted(
        DONE_ID,
        draftOf([bench1, bench2, pullup1], {
          startedAt: '2026-09-29T10:00:00.000Z',
          endedAt: '2026-09-29T10:52:30.000Z',
        }),
      );

      expect(result).toMatchObject({
        startedAt: '2026-09-29T10:00:00.000Z',
        endedAt: '2026-09-29T10:52:30.000Z',
      });
      expect((await orderedSets(DONE_ID)).map((s) => s.completedAt)).toEqual([
        '2026-09-29T10:10:00.000Z',
        '2026-09-29T10:30:00.000Z',
        '2026-09-29T10:45:00.000Z',
      ]);
    });

    it('시각 범위를 줄이면 옮긴 completedAt이 범위 밖일 때 가까운 경계값으로 자른다', async () => {
      await repo.updateCompleted(
        DONE_ID,
        draftOf([bench1, bench2, pullup1], {
          startedAt: '2026-10-01T10:15:00.000Z',
          endedAt: '2026-10-01T10:40:00.000Z',
        }),
      );

      // 시작이 15분 늦어져 10:25, 10:45, 11:00으로 옮긴 뒤 종료 10:40으로 자른다
      expect((await orderedSets(DONE_ID)).map((s) => s.completedAt)).toEqual([
        '2026-10-01T10:25:00.000Z',
        '2026-10-01T10:40:00.000Z',
        '2026-10-01T10:40:00.000Z',
      ]);
    });

    it('종료만 바꾸면 범위 밖 값만 자른다', async () => {
      await repo.updateCompleted(
        DONE_ID,
        draftOf([bench1, bench2, pullup1], { endedAt: '2026-10-01T10:20:00.000Z' }),
      );

      expect((await orderedSets(DONE_ID)).map((s) => s.completedAt)).toEqual([
        '2026-10-01T10:10:00.000Z',
        '2026-10-01T10:20:00.000Z',
        '2026-10-01T10:20:00.000Z',
      ]);
    });

    it('완료 세트의 필수 값을 비우면 SetValidationError가 나고 아무것도 저장하지 않는다', async () => {
      await expect(
        repo.updateCompleted(
          DONE_ID,
          draftOf([{ ...bench1, weight: null }, { ...bench2, weight: 70 }, pullup1], {
            endedAt: '2026-10-01T11:00:00.000Z',
          }),
        ),
      ).rejects.toBeInstanceOf(SetValidationError);

      expect(await db.workoutSets.get(bench2.id)).toEqual(bench2);
      expect((await db.workoutSessions.get(DONE_ID))?.endedAt).toBe(ENDED);
    });

    it('시각 순서가 틀리거나 남는 세트가 없으면 거부한다', async () => {
      await expect(
        repo.updateCompleted(DONE_ID, draftOf([bench1], { endedAt: '2026-10-01T09:00:00.000Z' })),
      ).rejects.toBeInstanceOf(RangeError);
      await expect(
        repo.updateCompleted(
          DONE_ID,
          draftOf([bench1], {
            startedAt: '2026-10-08T00:00:00.000Z',
            endedAt: '2026-10-08T00:00:00.000Z',
          }),
        ),
      ).rejects.toBeInstanceOf(RangeError);
      await expect(
        repo.updateCompleted(
          DONE_ID,
          draftOf([], { removedSetIds: [bench1.id, bench2.id, pullup1.id] }),
        ),
      ).rejects.toBeInstanceOf(RangeError);
      expect(await orderedSets(DONE_ID)).toHaveLength(3);
    });

    it('초안에 없는 세트(다른 탭이 추가)는 남기고, 그사이 지워진 세트의 수정은 건너뛴다', async () => {
      const otherTab = doneSet(BENCH_ID, { weight: 40, reps: 5, setOrder: 2 });
      await db.workoutSets.add(otherTab);
      await db.workoutSets.update(bench2.id, { deletedAt: SEED_AT });

      await repo.updateCompleted(DONE_ID, draftOf([bench1, { ...bench2, weight: 99 }, pullup1]));

      expect((await db.workoutSets.get(bench2.id))?.weight).toBe(60);
      expect((await orderedSets(DONE_ID)).map((s) => [s.id, s.setOrder])).toEqual([
        [bench1.id, 0],
        [otherTab.id, 1],
        [pullup1.id, 0],
      ]);
    });

    it('삭제된 세션이나 진행 중 세션은 SessionNotEditableError가 나고 아무것도 쓰지 않는다', async () => {
      await repo.remove(DONE_ID);
      await expect(
        repo.updateCompleted(DONE_ID, draftOf([{ ...bench1, weight: 70 }])),
      ).rejects.toBeInstanceOf(SessionNotEditableError);
      await expect(repo.remove(DONE_ID)).rejects.toBeInstanceOf(SessionNotEditableError);
      expect((await db.workoutSets.get(bench1.id))?.weight).toBe(60);

      const started = await repo.start({ routineId: null });
      await expect(repo.updateCompleted(started.id, draftOf([]))).rejects.toBeInstanceOf(
        SessionNotEditableError,
      );
      await expect(repo.remove(started.id)).rejects.toBeInstanceOf(SessionNotEditableError);
      expect((await db.workoutSessions.get(started.id))?.deletedAt).toBeNull();
    });

    it('삭제하면 세션·세트에 같은 deletedAt을 쓰고, 복원하면 진행 중 세션이 있어도 COMPLETED로 되살린다 (5.3.4절)', async () => {
      // 삭제 전에 따로 지운 세트는 되살아나지 않는다
      await repo.updateCompleted(
        DONE_ID,
        draftOf([bench1, pullup1], { removedSetIds: [bench2.id] }),
      );
      await repo.start({ routineId: null });
      clock.advance(1000);

      const deleted = await repo.remove(DONE_ID);

      const at = '2026-10-07T09:00:01.000Z';
      expect(deleted).toMatchObject({ status: 'COMPLETED', deletedAt: at });
      const removed = await db.workoutSets.bulkGet([bench1.id, pullup1.id]);
      expect(removed.map((s) => s?.deletedAt)).toEqual([at, at]);

      clock.advance(1000);
      const restored = await repo.restore(DONE_ID);

      expect(restored).toMatchObject({ status: 'COMPLETED', deletedAt: null });
      expect((await orderedSets(DONE_ID)).map((s) => s.id)).toEqual([bench1.id, pullup1.id]);
    });
  });
});
