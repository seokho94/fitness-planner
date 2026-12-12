import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BuiltInExerciseReadOnlyError,
  DuplicateExerciseNameError,
  ExerciseInUseError,
  ExerciseNotFoundError,
  ExerciseValidationError,
  TrackingTypeLockedError,
} from '../../domain/errors';
import type { SessionStatus } from '../../domain/enums';
import type {
  Exercise,
  RoutineExercise,
  UUID,
  WorkoutSession,
  WorkoutSet,
} from '../../domain/types';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import type { ExerciseInput } from '../repositories/exerciseRepository';
import type { FitnessDb } from './db';
import { DexieExerciseRepository } from './exerciseRepository';

const LATER = '2026-10-07T09:05:00.000Z';
const SEED_AT = '2026-10-01T00:00:00.000Z';
const BENCH_ID = '0192a000-0000-7000-8000-000000000001';
const PULLUP_ID = '0192a000-0000-7000-8000-000000000028';
const ROUTINE_A = '01999a3c-0000-7000-8000-00000000000a';
const ROUTINE_B = '01999a3c-0000-7000-8000-00000000000b';

function builtIn(id: UUID, fields: Partial<Exercise>): Exercise {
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

const BENCH = builtIn(BENCH_ID, {
  name: '바벨 벤치프레스',
  secondaryMuscles: ['TRICEPS', 'SHOULDERS'],
});
const PULLUP = builtIn(PULLUP_ID, {
  name: '풀업',
  primaryMuscle: 'BACK',
  equipment: 'BODYWEIGHT',
  trackingType: 'REPS_ONLY',
});

const Y_RAISE: ExerciseInput = {
  name: '케이블 Y 레이즈',
  primaryMuscle: 'SHOULDERS',
  secondaryMuscles: ['BACK'],
  equipment: 'CABLE',
  trackingType: 'WEIGHT_REPS',
};

let seq = 0;
function testId(): UUID {
  return `01999a3c-1111-7000-8000-${String(++seq).padStart(12, '0')}`;
}

describe('DexieExerciseRepository (T1 8.2절, T3 2·7·8장)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let repo: DexieExerciseRepository;

  beforeEach(async () => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    repo = new DexieExerciseRepository(db, { clock });
    await db.exercises.bulkAdd([BENCH, PULLUP]);
  });

  afterEach(() => {
    env.close();
  });

  async function addRoutineExercise(
    routineId: UUID,
    exerciseId: UUID,
    orderIndex: number,
    deletedAt: string | null = null,
  ): Promise<RoutineExercise> {
    const item: RoutineExercise = {
      id: testId(),
      createdAt: SEED_AT,
      updatedAt: SEED_AT,
      deletedAt,
      routineId,
      exerciseId,
      orderIndex,
      targetSets: 3,
      targetReps: 10,
      targetWeight: null,
      targetDurationSec: null,
      restSec: null,
    };
    await db.routineExercises.add(item);
    return item;
  }

  async function addSession(
    status: SessionStatus,
    deletedAt: string | null = null,
  ): Promise<WorkoutSession> {
    const session: WorkoutSession = {
      id: testId(),
      createdAt: SEED_AT,
      updatedAt: SEED_AT,
      deletedAt,
      routineId: null,
      status,
      startedAt: SEED_AT,
      endedAt: status === 'COMPLETED' ? SEED_AT : null,
      note: '',
      restTimerEndsAt: null,
    };
    await db.workoutSessions.add(session);
    return session;
  }

  async function addSet(
    sessionId: UUID,
    exerciseId: UUID,
    deletedAt: string | null = null,
  ): Promise<WorkoutSet> {
    const set: WorkoutSet = {
      id: testId(),
      createdAt: SEED_AT,
      updatedAt: SEED_AT,
      deletedAt,
      sessionId,
      exerciseId,
      exerciseOrder: 0,
      setOrder: 0,
      setType: 'NORMAL',
      weight: 20,
      reps: 10,
      durationSec: null,
      rpe: null,
      isCompleted: true,
      completedAt: SEED_AT,
    };
    await db.workoutSets.add(set);
    return set;
  }

  describe('save() 생성', () => {
    it('isCustom=true와 공통 필드를 채워 저장한다', async () => {
      const created = await repo.save(Y_RAISE);

      expect(created).toMatchObject({
        ...Y_RAISE,
        isCustom: true,
        createdAt: TEST_NOW,
        updatedAt: TEST_NOW,
        deletedAt: null,
      });
      expect(await db.exercises.get(created.id)).toEqual(created);
    });

    it('이름을 가공해 저장한다', async () => {
      const created = await repo.save({ ...Y_RAISE, name: '  원암   케이블  로우 ' });

      expect(created.name).toBe('원암 케이블 로우');
    });

    it("' 바벨 벤치프레스 '는 시드 이름과 중복이라 DuplicateExerciseNameError", async () => {
      await expect(repo.save({ ...Y_RAISE, name: ' 바벨 벤치프레스 ' })).rejects.toBeInstanceOf(
        DuplicateExerciseNameError,
      );
      expect(await db.exercises.count()).toBe(2);
    });

    it('대소문자·안쪽 공백이 달라도 중복이다', async () => {
      await repo.save({ ...Y_RAISE, name: 'Lat Pulldown' });

      await expect(repo.save({ ...Y_RAISE, name: 'lat pull down' })).rejects.toBeInstanceOf(
        DuplicateExerciseNameError,
      );
      await expect(repo.save({ ...Y_RAISE, name: '바벨 벤치 프레스' })).rejects.toThrow(
        '이미 있는 운동이에요: 바벨 벤치프레스',
      );
    });

    it('삭제된 운동의 이름은 다시 쓸 수 있다', async () => {
      const first = await repo.save(Y_RAISE);
      await repo.remove(first.id);

      const second = await repo.save(Y_RAISE);

      expect(second.id).not.toBe(first.id);
    });

    it('50자는 받고 51자·빈 이름은 ExerciseValidationError', async () => {
      expect((await repo.save({ ...Y_RAISE, name: '가'.repeat(50) })).name).toHaveLength(50);
      await expect(repo.save({ ...Y_RAISE, name: '나'.repeat(51) })).rejects.toBeInstanceOf(
        ExerciseValidationError,
      );
      await expect(repo.save({ ...Y_RAISE, name: '   ' })).rejects.toBeInstanceOf(
        ExerciseValidationError,
      );
    });

    it('주 부위와 같은 보조 부위는 ExerciseValidationError', async () => {
      await expect(
        repo.save({ ...Y_RAISE, secondaryMuscles: ['SHOULDERS'] }),
      ).rejects.toBeInstanceOf(ExerciseValidationError);
    });
  });

  describe('save() 수정', () => {
    it('필드를 바꾸고 updatedAt을 갱신한다', async () => {
      const created = await repo.save(Y_RAISE);
      clock.set(LATER);

      const updated = await repo.save({ ...Y_RAISE, id: created.id, name: '케이블 Y-레이즈' });

      expect(updated).toMatchObject({
        id: created.id,
        name: '케이블 Y-레이즈',
        createdAt: TEST_NOW,
        updatedAt: LATER,
        isCustom: true,
      });
      expect(await db.exercises.get(created.id)).toEqual(updated);
    });

    it('자기 이름과는 중복이 아니다', async () => {
      const created = await repo.save({ ...Y_RAISE, name: '랫풀 다운' });

      const updated = await repo.save({ ...Y_RAISE, id: created.id, name: '랫풀다운' });

      expect(updated.name).toBe('랫풀다운');
    });

    it('다른 운동 이름으로 바꾸면 DuplicateExerciseNameError', async () => {
      const created = await repo.save(Y_RAISE);

      await expect(
        repo.save({ ...Y_RAISE, id: created.id, name: '풀 업' }),
      ).rejects.toBeInstanceOf(DuplicateExerciseNameError);
    });

    it('바뀐 값이 없으면 쓰지 않는다', async () => {
      const created = await repo.save(Y_RAISE);
      clock.set(LATER);

      expect(await repo.save({ ...Y_RAISE, id: created.id })).toEqual(created);
    });

    it('기본 운동을 save하면 BuiltInExerciseReadOnlyError', async () => {
      await expect(
        repo.save({
          id: BENCH_ID,
          name: '바벨 벤치프레스 2',
          primaryMuscle: 'CHEST',
          secondaryMuscles: [],
          equipment: 'BARBELL',
          trackingType: 'WEIGHT_REPS',
        }),
      ).rejects.toBeInstanceOf(BuiltInExerciseReadOnlyError);
      expect(await db.exercises.get(BENCH_ID)).toEqual(BENCH);
    });

    it('없거나 삭제된 운동은 ExerciseNotFoundError', async () => {
      await expect(repo.save({ ...Y_RAISE, id: testId() })).rejects.toBeInstanceOf(
        ExerciseNotFoundError,
      );
      const created = await repo.save(Y_RAISE);
      await repo.remove(created.id);
      await expect(repo.save({ ...Y_RAISE, id: created.id })).rejects.toBeInstanceOf(
        ExerciseNotFoundError,
      );
    });
  });

  describe('기록 유형 잠금 (T3 8.4절)', () => {
    it('참조가 없으면 바꿀 수 있다', async () => {
      const created = await repo.save({ ...Y_RAISE, trackingType: 'REPS_ONLY' });

      expect(await repo.isTrackingTypeLocked(created.id)).toBe(false);
      const updated = await repo.save({ ...Y_RAISE, id: created.id, trackingType: 'DURATION' });
      expect(updated.trackingType).toBe('DURATION');
    });

    it('RoutineExercise가 참조하면 trackingType 변경은 TrackingTypeLockedError', async () => {
      const created = await repo.save(Y_RAISE);
      await addRoutineExercise(ROUTINE_A, created.id, 0);

      expect(await repo.isTrackingTypeLocked(created.id)).toBe(true);
      await expect(
        repo.save({ ...Y_RAISE, id: created.id, trackingType: 'REPS_ONLY' }),
      ).rejects.toBeInstanceOf(TrackingTypeLockedError);
      expect(await db.exercises.get(created.id)).toEqual(created);
    });

    it('soft delete된 WorkoutSet도 참조로 센다', async () => {
      const created = await repo.save(Y_RAISE);
      const session = await addSession('COMPLETED', LATER);
      await addSet(session.id, created.id, LATER);

      expect(await repo.isTrackingTypeLocked(created.id)).toBe(true);
      await expect(
        repo.save({ ...Y_RAISE, id: created.id, trackingType: 'DURATION' }),
      ).rejects.toBeInstanceOf(TrackingTypeLockedError);
    });

    it('잠겨 있어도 다른 필드는 바꿀 수 있다', async () => {
      const created = await repo.save(Y_RAISE);
      await addRoutineExercise(ROUTINE_A, created.id, 0);

      const updated = await repo.save({ ...Y_RAISE, id: created.id, equipment: 'BAND' });

      expect(updated.equipment).toBe('BAND');
    });
  });

  describe('remove()', () => {
    it('soft delete하고 기본 조회에서 뺀다', async () => {
      const created = await repo.save(Y_RAISE);
      clock.set(LATER);

      const deleted = await repo.remove(created.id);

      expect(deleted).toMatchObject({ deletedAt: LATER, updatedAt: LATER });
      expect(await repo.getById(created.id)).toBeUndefined();
      expect(await repo.getById(created.id, { includeDeleted: true })).toEqual(deleted);
      expect((await repo.list()).map((e) => e.id)).not.toContain(created.id);
    });

    it('기본 운동을 remove하면 BuiltInExerciseReadOnlyError', async () => {
      await expect(repo.remove(BENCH_ID)).rejects.toBeInstanceOf(BuiltInExerciseReadOnlyError);
      expect(await db.exercises.get(BENCH_ID)).toEqual(BENCH);
    });

    it('없는 운동은 ExerciseNotFoundError', async () => {
      await expect(repo.remove(testId())).rejects.toBeInstanceOf(ExerciseNotFoundError);
    });

    it('참조하던 RoutineExercise의 deletedAt을 같은 값으로 설정하고 남은 항목을 다시 매긴다', async () => {
      const created = await repo.save(Y_RAISE);
      const a0 = await addRoutineExercise(ROUTINE_A, BENCH_ID, 0);
      const a1 = await addRoutineExercise(ROUTINE_A, created.id, 1);
      const a2 = await addRoutineExercise(ROUTINE_A, PULLUP_ID, 2);
      const b0 = await addRoutineExercise(ROUTINE_B, created.id, 0);
      clock.set(LATER);

      const deleted = await repo.remove(created.id);

      expect(deleted.deletedAt).toBe(LATER);
      expect(await db.routineExercises.get(a1.id)).toMatchObject({
        deletedAt: LATER,
        updatedAt: LATER,
      });
      expect(await db.routineExercises.get(b0.id)).toMatchObject({ deletedAt: LATER });
      expect(await db.routineExercises.get(a0.id)).toEqual(a0);
      expect(await db.routineExercises.get(a2.id)).toMatchObject({
        orderIndex: 1,
        updatedAt: LATER,
        deletedAt: null,
      });
    });

    it('이미 삭제된 RoutineExercise는 deletedAt을 바꾸지 않는다', async () => {
      const created = await repo.save(Y_RAISE);
      const old = await addRoutineExercise(ROUTINE_A, created.id, 0, SEED_AT);
      clock.set(LATER);

      await repo.remove(created.id);

      expect(await db.routineExercises.get(old.id)).toEqual(old);
    });

    it('진행 중 세션에서 쓰는 운동은 ExerciseInUseError이고 아무것도 바꾸지 않는다', async () => {
      const created = await repo.save(Y_RAISE);
      const item = await addRoutineExercise(ROUTINE_A, created.id, 0);
      const session = await addSession('IN_PROGRESS');
      await addSet(session.id, created.id);

      await expect(repo.remove(created.id)).rejects.toBeInstanceOf(ExerciseInUseError);
      expect(await db.exercises.get(created.id)).toEqual(created);
      expect(await db.routineExercises.get(item.id)).toEqual(item);
    });

    it('완료된 세션이나 삭제된 세트만 있으면 삭제할 수 있다', async () => {
      const created = await repo.save(Y_RAISE);
      const done = await addSession('COMPLETED');
      await addSet(done.id, created.id);
      const inProgress = await addSession('IN_PROGRESS');
      await addSet(inProgress.id, created.id, SEED_AT);

      const deleted = await repo.remove(created.id);

      expect(deleted.deletedAt).toBe(TEST_NOW);
    });
  });

  async function addRoutine(id: UUID, name: string, deletedAt: string | null = null) {
    await db.routines.add({
      id,
      createdAt: SEED_AT,
      updatedAt: SEED_AT,
      deletedAt,
      name,
      note: '',
    });
  }

  const LATEST = '2026-10-07T09:10:00.000Z';

  describe('restore() (T3 7.3절 실행 취소)', () => {
    it('운동과 같은 deletedAt의 RoutineExercise를 되살리고 원래 자리에 끼운다', async () => {
      await addRoutine(ROUTINE_A, '상체 A');
      const created = await repo.save(Y_RAISE);
      const a0 = await addRoutineExercise(ROUTINE_A, BENCH_ID, 0);
      const a1 = await addRoutineExercise(ROUTINE_A, created.id, 1);
      const a2 = await addRoutineExercise(ROUTINE_A, PULLUP_ID, 2);
      clock.set(LATER);
      const deleted = await repo.remove(created.id);
      clock.set(LATEST);

      const restored = await repo.restore(created.id, LATER);

      expect(restored).toMatchObject({ deletedAt: null, updatedAt: LATEST });
      expect(await repo.getById(created.id)).toEqual(restored);
      expect(deleted.deletedAt).toBe(LATER);
      expect(await db.routineExercises.get(a0.id)).toMatchObject({ orderIndex: 0 });
      expect(await db.routineExercises.get(a1.id)).toMatchObject({
        orderIndex: 1,
        deletedAt: null,
        updatedAt: LATEST,
      });
      expect(await db.routineExercises.get(a2.id)).toMatchObject({ orderIndex: 2, deletedAt: null });
    });

    it('그 전에 지운 항목과 지워진 루틴의 항목은 되살리지 않는다', async () => {
      await addRoutine(ROUTINE_A, '상체 A');
      await addRoutine(ROUTINE_B, '하체 B');
      const created = await repo.save(Y_RAISE);
      const old = await addRoutineExercise(ROUTINE_A, created.id, 0, SEED_AT);
      const b0 = await addRoutineExercise(ROUTINE_B, created.id, 0);
      clock.set(LATER);
      await repo.remove(created.id);
      await db.routines.update(ROUTINE_B, { deletedAt: LATER });

      await repo.restore(created.id, LATER);

      expect(await db.routineExercises.get(old.id)).toEqual(old);
      expect(await db.routineExercises.get(b0.id)).toMatchObject({ deletedAt: LATER });
    });

    it('그 사이 같은 이름의 운동이 생기면 DuplicateExerciseNameError이고 그대로 둔다', async () => {
      const created = await repo.save(Y_RAISE);
      const deleted = await repo.remove(created.id);
      await repo.save({ ...Y_RAISE, name: '케이블Y레이즈' });

      const error = await repo.restore(created.id, TEST_NOW).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(DuplicateExerciseNameError);
      expect((error as Error).message).toBe('같은 이름의 운동이 있어 되돌리지 못했어요');
      expect(await db.exercises.get(created.id)).toEqual(deleted);
    });

    it('없는 운동은 ExerciseNotFoundError', async () => {
      await expect(repo.restore(testId(), TEST_NOW)).rejects.toBeInstanceOf(ExerciseNotFoundError);
    });
  });

  describe('getUsage()', () => {
    it('살아 있는 루틴 이름, 세트 수, 완료 세트 수, 진행 중 세션 사용 여부를 돌려준다', async () => {
      await addRoutine(ROUTINE_A, '어깨 집중');
      await addRoutine(ROUTINE_B, '상체 A');
      const gone = testId();
      await addRoutine(gone, '지운 루틴', SEED_AT);
      const created = await repo.save(Y_RAISE);
      await addRoutineExercise(ROUTINE_A, created.id, 0);
      await addRoutineExercise(ROUTINE_B, created.id, 0);
      await addRoutineExercise(gone, created.id, 0);
      const done = await addSession('COMPLETED');
      await addSet(done.id, created.id);
      await addSet(done.id, created.id);
      await addSet(done.id, created.id, SEED_AT);
      const draft = await db.workoutSets.get((await addSet(done.id, created.id)).id);
      if (draft) await db.workoutSets.put({ ...draft, isCompleted: false, completedAt: null });

      expect(await repo.getUsage(created.id)).toEqual({
        routineNames: ['상체 A', '어깨 집중'],
        setCount: 3,
        completedSetCount: 2,
        inUse: false,
      });

      const inProgress = await addSession('IN_PROGRESS');
      await addSet(inProgress.id, created.id);
      expect((await repo.getUsage(created.id)).inUse).toBe(true);
    });
  });

  describe('list()', () => {
    beforeEach(async () => {
      const fields = { ...Y_RAISE, secondaryMuscles: [] };
      await repo.save({ ...fields, name: '덤벨 컬', primaryMuscle: 'BICEPS', equipment: 'DUMBBELL' });
      await repo.save({ ...fields, name: '가슴 운동 10', primaryMuscle: 'CHEST', equipment: 'DUMBBELL' });
      await repo.save({ ...fields, name: '가슴 운동 2', primaryMuscle: 'CHEST', equipment: 'MACHINE' });
    });

    it('이름 가나다순(숫자는 수 크기순)으로 돌려준다', async () => {
      expect((await repo.list()).map((e) => e.name)).toEqual([
        '가슴 운동 2',
        '가슴 운동 10',
        '덤벨 컬',
        '바벨 벤치프레스',
        '풀업',
      ]);
    });

    it('부위는 OR, 부위와 장비는 AND로 거른다', async () => {
      const chestOrBack = await repo.list({ muscles: ['CHEST', 'BACK'] });
      expect(chestOrBack.map((e) => e.name)).toEqual([
        '가슴 운동 2',
        '가슴 운동 10',
        '바벨 벤치프레스',
        '풀업',
      ]);

      const chestDumbbell = await repo.list({ muscles: ['CHEST'], equipments: ['DUMBBELL'] });
      expect(chestDumbbell.map((e) => e.name)).toEqual(['가슴 운동 10']);
    });

    it('빈 배열은 전체다', async () => {
      expect(await repo.list({ muscles: [], equipments: [] })).toHaveLength(5);
    });
  });
});
