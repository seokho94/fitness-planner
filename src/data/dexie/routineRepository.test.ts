import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RoutineExerciseUnavailableError,
  RoutineNotFoundError,
  RoutineValidationError,
} from '../../domain/errors';
import type { Exercise, UUID, WeeklyPlan } from '../../domain/types';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDbEnv, type TestDbEnv } from '../../test/db';
import type { RoutineExerciseInput } from '../repositories/routineRepository';
import type { FitnessDb } from './db';
import { DexieRoutineRepository } from './routineRepository';

const LATER = '2026-10-07T09:05:00.000Z';
const SEED_AT = '2026-10-01T00:00:00.000Z';
const BENCH_ID = '0192a000-0000-7000-8000-000000000001';
const PULLUP_ID = '0192a000-0000-7000-8000-000000000028';
const PLANK_ID = '0192a000-0000-7000-8000-000000000050';
const SQUAT_ID = '0192a000-0000-7000-8000-000000000060';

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
];

const bench = (fields: Partial<RoutineExerciseInput> = {}): RoutineExerciseInput => ({
  exerciseId: BENCH_ID,
  targetSets: 4,
  targetReps: 8,
  targetWeight: 60,
  targetDurationSec: null,
  ...fields,
});
const pullup = (fields: Partial<RoutineExerciseInput> = {}): RoutineExerciseInput => ({
  exerciseId: PULLUP_ID,
  targetSets: 3,
  targetReps: 10,
  targetWeight: null,
  targetDurationSec: null,
  ...fields,
});
const plank = (fields: Partial<RoutineExerciseInput> = {}): RoutineExerciseInput => ({
  exerciseId: PLANK_ID,
  targetSets: 3,
  targetReps: null,
  targetWeight: null,
  targetDurationSec: 90,
  ...fields,
});
const squat = (fields: Partial<RoutineExerciseInput> = {}): RoutineExerciseInput => ({
  exerciseId: SQUAT_ID,
  targetSets: 5,
  targetReps: 5,
  targetWeight: null,
  targetDurationSec: null,
  ...fields,
});

describe('DexieRoutineRepository (T1 2.2·2.3절, T5 4.5~4.7절)', () => {
  let env: TestDbEnv;
  let db: FitnessDb;
  let clock: TestClock;
  let repo: DexieRoutineRepository;

  beforeEach(async () => {
    env = createTestDbEnv();
    db = env.open();
    clock = createTestClock();
    repo = new DexieRoutineRepository(db, { clock });
    await db.exercises.bulkAdd(EXERCISES);
  });

  afterEach(() => {
    env.close();
  });

  describe('save', () => {
    it('새 루틴과 항목을 orderIndex 0..n-1로 저장한다 (RT01-AC-01)', async () => {
      const saved = await repo.save({ name: '  상체 A ' }, [bench(), pullup(), plank()]);

      expect(saved.routine).toMatchObject({ name: '상체 A', note: '', createdAt: TEST_NOW, deletedAt: null });
      const items = await db.routineExercises.where('routineId').equals(saved.routine.id).sortBy('orderIndex');
      expect(items.map((i) => [i.exerciseId, i.orderIndex])).toEqual([
        [BENCH_ID, 0],
        [PULLUP_ID, 1],
        [PLANK_ID, 2],
      ]);
      expect(items[0]).toMatchObject({
        targetSets: 4,
        targetReps: 8,
        targetWeight: 60,
        targetDurationSec: null,
        restSec: null,
        createdAt: TEST_NOW,
        updatedAt: TEST_NOW,
        deletedAt: null,
      });
      expect(await db.routines.get(saved.routine.id)).toEqual(saved.routine);
    });

    it('편집 저장 시 순서를 다시 매기고 빠진 항목은 soft delete한다 (RT02-AC-01·04)', async () => {
      const first = await repo.save({ name: '상체 A' }, [bench(), pullup(), plank()]);
      const [b, p, k] = first.exercises;
      clock.set(LATER);

      const saved = await repo.save({ id: first.routine.id, name: '상체 A' }, [
        { ...plank(), id: k!.id },
        { ...bench({ targetWeight: 65 }), id: b!.id },
        squat(),
      ]);

      expect(saved.exercises.map((i) => [i.exerciseId, i.orderIndex])).toEqual([
        [PLANK_ID, 0],
        [BENCH_ID, 1],
        [SQUAT_ID, 2],
      ]);
      expect(saved.exercises[0]!.id).toBe(k!.id);
      expect(saved.exercises[1]).toMatchObject({ id: b!.id, targetWeight: 65, updatedAt: LATER });
      expect(await db.routineExercises.get(p!.id)).toMatchObject({ deletedAt: LATER, updatedAt: LATER });
      const alive = (await db.routineExercises.where('routineId').equals(first.routine.id).toArray())
        .filter((i) => i.deletedAt === null)
        .map((i) => i.orderIndex)
        .sort();
      expect(alive).toEqual([0, 1, 2]);
      expect(saved.routine.updatedAt).toBe(LATER);
    });

    it('바뀐 값이 없으면 쓰지 않는다', async () => {
      const first = await repo.save({ name: '상체 A' }, [bench()]);
      clock.set(LATER);
      const saved = await repo.save({ id: first.routine.id, name: '상체 A' }, [
        { ...bench(), id: first.exercises[0]!.id },
      ]);
      expect(saved.routine.updatedAt).toBe(TEST_NOW);
      expect(saved.exercises[0]!.updatedAt).toBe(TEST_NOW);
    });

    it('restSec를 생략하면 기존 값을 유지한다', async () => {
      const first = await repo.save({ name: '상체 A' }, [bench({ restSec: 120 })]);
      const saved = await repo.save({ id: first.routine.id, name: '상체 A' }, [
        { ...bench({ targetSets: 5 }), id: first.exercises[0]!.id, restSec: undefined },
      ]);
      expect(saved.exercises[0]).toMatchObject({ targetSets: 5, restSec: 120 });
    });

    it('같은 운동을 두 번 넣으면 검증 오류가 난다', async () => {
      const error = await repo.save({ name: '상체 A' }, [bench(), pullup(), bench()]).catch((e) => e);
      expect(error).toBeInstanceOf(RoutineValidationError);
      expect(error.issues).toEqual([{ path: 'items.2.exerciseId', message: '같은 운동이 두 번 들어 있어요' }]);
      expect(await db.routines.count()).toBe(0);
      expect(await db.routineExercises.count()).toBe(0);
    });

    it('DURATION 운동의 targetReps가 null이 아니면 거부한다', async () => {
      const error = await repo.save({ name: '코어' }, [plank({ targetReps: 10 })]).catch((e) => e);
      expect(error).toBeInstanceOf(RoutineValidationError);
      expect(error.issues).toContainEqual(expect.objectContaining({ path: 'items.0.targetReps' }));
      expect(await db.routines.count()).toBe(0);
    });

    it.each([
      ['WEIGHT_REPS targetReps 누락', bench({ targetReps: null }), 'items.0.targetReps'],
      ['REPS_ONLY targetWeight', pullup({ targetWeight: 10 }), 'items.0.targetWeight'],
      ['DURATION targetDurationSec 누락', plank({ targetDurationSec: null }), 'items.0.targetDurationSec'],
      ['WEIGHT_REPS targetDurationSec', bench({ targetDurationSec: 30 }), 'items.0.targetDurationSec'],
      ['세트 0', bench({ targetSets: 0 }), 'items.0.targetSets'],
      ['세트 21', bench({ targetSets: 21 }), 'items.0.targetSets'],
      ['횟수 101', bench({ targetReps: 101 }), 'items.0.targetReps'],
      ['중량 1000.5', bench({ targetWeight: 1000.5 }), 'items.0.targetWeight'],
      ['중량 소수 셋째 자리', bench({ targetWeight: 60.125 }), 'items.0.targetWeight'],
      ['시간 3601초', plank({ targetDurationSec: 3601 }), 'items.0.targetDurationSec'],
      ['휴식 5초', bench({ restSec: 5 }), 'items.0.restSec'],
    ])('목표값 규칙 위반을 거부한다: %s', async (_, item, path) => {
      const error = await repo.save({ name: '루틴' }, [item]).catch((e) => e);
      expect(error).toBeInstanceOf(RoutineValidationError);
      expect(error.issues.map((i: { path: string }) => i.path)).toContain(path);
    });

    it('WEIGHT_REPS 중량은 비워 두거나 0일 수 있다 (RT01-AC-02)', async () => {
      const saved = await repo.save({ name: '루틴' }, [bench({ targetWeight: null }), squat({ targetWeight: 0 })]);
      expect(saved.exercises.map((i) => i.targetWeight)).toEqual([null, 0]);
    });

    it.each([
      ['빈 이름', '   ', 'name', '루틴 이름을 입력해 주세요'],
      ['51자 이름', 'ㄱ'.repeat(51), 'name', '50자 이내로 입력해 주세요'],
    ])('이름 규칙 위반을 거부한다: %s', async (_, name, path, message) => {
      const error = await repo.save({ name }, [bench()]).catch((e) => e);
      expect(error).toBeInstanceOf(RoutineValidationError);
      expect(error.issues).toEqual([{ path, message }]);
    });

    it('50자 이름과 같은 이름의 루틴은 허용한다', async () => {
      await repo.save({ name: 'ㄱ'.repeat(50) }, [bench()]);
      await repo.save({ name: 'ㄱ'.repeat(50) }, [bench()]);
      expect(await db.routines.count()).toBe(2);
    });

    it('메모 501자와 항목 0개를 거부한다', async () => {
      await expect(repo.save({ name: 'A', note: 'x'.repeat(501) }, [bench()])).rejects.toBeInstanceOf(
        RoutineValidationError,
      );
      await expect(repo.save({ name: 'A' }, [])).rejects.toThrow('운동을 하나 이상 추가해 주세요');
    });

    it('없거나 삭제된 운동을 가리키면 RoutineExerciseUnavailableError', async () => {
      await db.exercises.update(SQUAT_ID, { deletedAt: TEST_NOW });
      const missing = '0192a000-0000-7000-8000-0000000000ff';
      const error = await repo
        .save({ name: 'A' }, [bench(), squat(), bench({ exerciseId: missing })])
        .catch((e) => e);
      expect(error).toBeInstanceOf(RoutineExerciseUnavailableError);
      expect(error.exerciseIds).toEqual([SQUAT_ID, missing]);
    });

    it('삭제된 루틴을 저장하면 RoutineNotFoundError', async () => {
      const first = await repo.save({ name: 'A' }, [bench()]);
      await repo.remove(first.routine.id);
      await expect(repo.save({ id: first.routine.id, name: 'A' }, [bench()])).rejects.toBeInstanceOf(
        RoutineNotFoundError,
      );
    });

    it('다른 루틴의 항목 id를 넣으면 거부한다', async () => {
      const a = await repo.save({ name: 'A' }, [bench()]);
      const b = await repo.save({ name: 'B' }, [pullup()]);
      const error = await repo
        .save({ id: b.routine.id, name: 'B' }, [{ ...bench(), id: a.exercises[0]!.id }])
        .catch((e) => e);
      expect(error).toBeInstanceOf(RoutineValidationError);
      expect(error.issues).toEqual([{ path: 'items.0.id', message: '이 루틴의 항목이 아니에요' }]);
    });
  });

  describe('list·getWithExercises', () => {
    it('살아 있는 루틴을 updatedAt 최신순으로 돌려준다', async () => {
      const a = await repo.save({ name: 'A' }, [bench()]);
      clock.advance(1000);
      const b = await repo.save({ name: 'B' }, [bench()]);
      clock.advance(1000);
      const c = await repo.save({ name: 'C' }, [bench()]);
      clock.advance(1000);
      await repo.save({ id: a.routine.id, name: 'A2' }, [{ ...bench(), id: a.exercises[0]!.id }]);
      await repo.remove(c.routine.id);

      expect((await repo.list()).map((r) => r.name)).toEqual(['A2', 'B']);
      expect(b.routine.name).toBe('B');
    });

    it('살아 있는 항목을 orderIndex 순으로 돌려준다', async () => {
      const saved = await repo.save({ name: 'A' }, [pullup(), bench()]);
      const result = await repo.getWithExercises(saved.routine.id);
      expect(result?.exercises.map((i) => i.exerciseId)).toEqual([PULLUP_ID, BENCH_ID]);
    });

    it('삭제된 루틴은 기본으로 숨기고, includeDeleted면 함께 지워진 항목과 돌려준다', async () => {
      const saved = await repo.save({ name: 'A' }, [pullup(), bench()]);
      clock.set(LATER);
      await repo.remove(saved.routine.id);

      expect(await repo.getWithExercises(saved.routine.id)).toBeUndefined();
      const result = await repo.getWithExercises(saved.routine.id, { includeDeleted: true });
      expect(result?.routine.deletedAt).toBe(LATER);
      expect(result?.exercises.map((i) => i.exerciseId)).toEqual([PULLUP_ID, BENCH_ID]);
    });
  });

  describe('remove', () => {
    it('RoutineExercise와 WeeklyPlan을 같은 deletedAt으로 지운다', async () => {
      const saved = await repo.save({ name: 'A' }, [bench(), pullup()]);
      const other = await repo.save({ name: 'B' }, [bench()]);
      const plan = (dayOfWeek: WeeklyPlan['dayOfWeek'], routineId: UUID, n: number): WeeklyPlan => ({
        id: `01999a3c-2222-7000-8000-${String(n).padStart(12, '0')}`,
        createdAt: SEED_AT,
        updatedAt: SEED_AT,
        deletedAt: null,
        dayOfWeek,
        routineId,
      });
      await db.weeklyPlans.bulkAdd([plan(1, saved.routine.id, 1), plan(4, saved.routine.id, 2), plan(2, other.routine.id, 3)]);
      clock.set(LATER);

      const deleted = await repo.remove(saved.routine.id);

      expect(deleted).toMatchObject({ deletedAt: LATER, updatedAt: LATER });
      const items = await db.routineExercises.where('routineId').equals(saved.routine.id).toArray();
      expect(items.map((i) => i.deletedAt)).toEqual([LATER, LATER]);
      const plans = await db.weeklyPlans.where('routineId').equals(saved.routine.id).toArray();
      expect(plans.map((p) => [p.deletedAt, p.updatedAt])).toEqual([
        [LATER, LATER],
        [LATER, LATER],
      ]);
      expect((await db.weeklyPlans.get(plan(2, other.routine.id, 3).id))?.deletedAt).toBeNull();
      expect((await repo.getWithExercises(other.routine.id))?.exercises).toHaveLength(1);
    });

    it('이미 삭제된 루틴은 그대로, 없는 루틴은 RoutineNotFoundError', async () => {
      const saved = await repo.save({ name: 'A' }, [bench()]);
      const first = await repo.remove(saved.routine.id);
      clock.set(LATER);
      expect(await repo.remove(saved.routine.id)).toEqual(first);
      await expect(repo.remove('0192a000-0000-7000-8000-0000000000ff')).rejects.toBeInstanceOf(
        RoutineNotFoundError,
      );
    });
  });

  describe('restore (T5 7.1절)', () => {
    const plan = (dayOfWeek: WeeklyPlan['dayOfWeek'], routineId: UUID, n: number): WeeklyPlan => ({
      id: `01999a3c-3333-7000-8000-${String(n).padStart(12, '0')}`,
      createdAt: SEED_AT,
      updatedAt: SEED_AT,
      deletedAt: null,
      dayOfWeek,
      routineId,
    });

    it('삭제 후 실행 취소하면 RoutineExercise와 WeeklyPlan이 함께 되살아난다', async () => {
      const saved = await repo.save({ name: '상체 A' }, [bench(), pullup()]);
      await db.weeklyPlans.bulkAdd([plan(1, saved.routine.id, 1), plan(4, saved.routine.id, 2)]);
      // 편집 때 이미 빠진 항목은 되살리지 않는다.
      clock.advance(1000);
      await repo.save({ id: saved.routine.id, name: '상체 A' }, [
        { ...bench(), id: saved.exercises[0]!.id },
      ]);
      clock.set(LATER);
      const deleted = await repo.remove(saved.routine.id);

      const restored = await repo.restore(saved.routine.id, deleted.deletedAt!);

      expect(restored.deletedAt).toBeNull();
      expect((await repo.list()).map((r) => r.id)).toEqual([saved.routine.id]);
      const detail = await repo.getWithExercises(saved.routine.id);
      expect(detail?.exercises.map((i) => i.exerciseId)).toEqual([BENCH_ID]);
      const plans = await db.weeklyPlans.where('routineId').equals(saved.routine.id).toArray();
      expect(plans.map((p) => [p.dayOfWeek, p.deletedAt])).toEqual([
        [1, null],
        [4, null],
      ]);
    });

    it('그 사이 같은 요일에 다른 배정이 생겼으면 그 요일은 되살리지 않는다', async () => {
      const saved = await repo.save({ name: 'A' }, [bench()]);
      const other = await repo.save({ name: 'B' }, [pullup()]);
      await db.weeklyPlans.bulkAdd([plan(1, saved.routine.id, 1), plan(4, saved.routine.id, 2)]);
      clock.set(LATER);
      const deleted = await repo.remove(saved.routine.id);
      await db.weeklyPlans.add(plan(4, other.routine.id, 3));

      await repo.restore(saved.routine.id, deleted.deletedAt!);

      const alive = (await db.weeklyPlans.toArray()).filter((p) => p.deletedAt === null);
      expect(alive.map((p) => [p.dayOfWeek, p.routineId]).sort()).toEqual(
        [
          [1, saved.routine.id],
          [4, other.routine.id],
        ].sort(),
      );
    });

    it('그 사이 삭제된 운동의 항목은 되살리지 않는다', async () => {
      const saved = await repo.save({ name: 'A' }, [bench(), pullup()]);
      const deleted = await repo.remove(saved.routine.id);
      await db.exercises.update(PULLUP_ID, { deletedAt: LATER });

      await repo.restore(saved.routine.id, deleted.deletedAt!);

      const detail = await repo.getWithExercises(saved.routine.id);
      expect(detail?.exercises.map((i) => i.exerciseId)).toEqual([BENCH_ID]);
    });

    it('살아 있는 루틴은 그대로, deletedAt이 다르거나 없는 루틴은 RoutineNotFoundError', async () => {
      const saved = await repo.save({ name: 'A' }, [bench()]);
      expect(await repo.restore(saved.routine.id, LATER)).toEqual(saved.routine);
      await repo.remove(saved.routine.id);
      await expect(repo.restore(saved.routine.id, LATER)).rejects.toBeInstanceOf(
        RoutineNotFoundError,
      );
      await expect(
        repo.restore('0192a000-0000-7000-8000-0000000000ff', LATER),
      ).rejects.toBeInstanceOf(RoutineNotFoundError);
    });
  });
});
