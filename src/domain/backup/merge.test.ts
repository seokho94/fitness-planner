import { describe, expect, it } from 'vitest';
import type {
  BaseEntity,
  BodyMeasurement,
  DayOfWeek,
  Exercise,
  Routine,
  RoutineExercise,
  WeeklyPlan,
} from '../types';
import type { BackupDataV1 } from './importValidation';
import { mergeBackupData, suffixedName } from './merge';

const NOW = '2026-12-09T00:00:00.000Z';
const at = (day: number) => `2026-09-${String(day).padStart(2, '0')}T00:00:00.000Z`;

function base(id: string, updatedDay: number, deletedDay: number | null = null): BaseEntity {
  return {
    id,
    createdAt: at(1),
    updatedAt: at(updatedDay),
    deletedAt: deletedDay === null ? null : at(deletedDay),
  };
}

const routine = (id: string, updated: number, deleted: number | null = null): Routine => ({
  ...base(id, updated, deleted),
  name: `루틴 ${id}`,
  note: '',
});

const exercise = (
  id: string,
  updated: number,
  name: string,
  extra: Partial<Exercise> = {},
): Exercise => ({
  ...base(id, updated),
  name,
  primaryMuscle: 'CHEST',
  secondaryMuscles: [],
  equipment: 'BARBELL',
  trackingType: 'WEIGHT_REPS',
  isCustom: true,
  ...extra,
});

const item = (
  id: string,
  updated: number,
  routineId: string,
  exerciseId: string,
  orderIndex: number,
): RoutineExercise => ({
  ...base(id, updated),
  routineId,
  exerciseId,
  orderIndex,
  targetSets: 3,
  targetReps: 10,
  targetWeight: null,
  targetDurationSec: null,
  restSec: null,
});

const plan = (
  id: string,
  updated: number,
  dayOfWeek: DayOfWeek,
  routineId: string,
): WeeklyPlan => ({
  ...base(id, updated),
  dayOfWeek,
  routineId,
});

const measurement = (
  id: string,
  updated: number,
  measuredOn: string,
  deleted: number | null = null,
): BodyMeasurement => ({
  ...base(id, updated, deleted),
  measuredOn,
  weightKg: 70,
  bodyFatPercent: null,
  skeletalMuscleKg: null,
  note: '',
});

function data(partial: Partial<BackupDataV1> = {}): BackupDataV1 {
  return {
    exercises: [],
    routines: [],
    routineExercises: [],
    weeklyPlans: [],
    workoutSessions: [],
    workoutSets: [],
    bodyMeasurements: [],
    settings: [],
    ...partial,
  };
}

const merge = (device: BackupDataV1, file: BackupDataV1, seedIds: string[] = []) =>
  mergeBackupData(device, file, { now: NOW, seedExerciseIds: new Set(seedIds) });

/** 병합 결과를 기기 데이터에 반영한다(쓰기 흉내) */
function applied(device: BackupDataV1, result: ReturnType<typeof merge>): BackupDataV1 {
  const out = structuredClone(device);
  for (const name of Object.keys(out) as (keyof BackupDataV1)[]) {
    const rows = new Map<string, BaseEntity>(out[name].map((row) => [row.id, row]));
    for (const row of result.writes[name]) rows.set(row.id, row);
    (out[name] as BaseEntity[]) = [...rows.values()];
  }
  return out;
}

describe('mergeBackupData — 레코드 단위 LWW (T9 6.2절)', () => {
  it('기기에 없는 레코드는 추가로 센다', () => {
    const result = merge(data(), data({ routines: [routine('r1', 20)] }));

    expect(result.writes.routines).toEqual([routine('r1', 20)]);
    expect(result).toMatchObject({ added: 1, updated: 0 });
  });

  it('AC-IO05-1: 같은 id면 updatedAt이 늦은 파일 쪽이 남고 갱신 1건', () => {
    const device = data({ routines: [{ ...routine('r1', 20), name: '기기' }] });
    const file = data({ routines: [{ ...routine('r1', 22), name: '파일' }] });

    const result = merge(device, file);

    expect(result.writes.routines).toEqual([{ ...routine('r1', 22), name: '파일' }]);
    expect(result).toMatchObject({ added: 0, updated: 1 });
  });

  it('파일 updatedAt이 같거나 이르면 기기 쪽을 남기고 쓰지 않는다', () => {
    const device = data({ routines: [routine('r1', 20), routine('r2', 20)] });
    const file = data({
      routines: [
        { ...routine('r1', 20), name: '같은 시각' },
        { ...routine('r2', 10), name: '이른 시각' },
      ],
    });

    const result = merge(device, file);

    expect(result.writes.routines).toEqual([]);
    expect(result).toMatchObject({ added: 0, updated: 0 });
  });

  it('AC-IO05-2: 기기에서 9/23에 지운 체성분이 파일에 9/10 살아 있으면 삭제 상태를 유지한다', () => {
    const device = data({ bodyMeasurements: [measurement('m1', 23, '2026-09-01', 23)] });
    const file = data({ bodyMeasurements: [measurement('m1', 10, '2026-09-01')] });

    expect(merge(device, file).writes.bodyMeasurements).toEqual([]);
  });

  it('파일 쪽 삭제가 더 최근이면 삭제 상태로 교체한다', () => {
    const device = data({ bodyMeasurements: [measurement('m1', 10, '2026-09-01')] });
    const file = data({ bodyMeasurements: [measurement('m1', 23, '2026-09-01', 23)] });

    expect(merge(device, file).writes.bodyMeasurements).toEqual([
      measurement('m1', 23, '2026-09-01', 23),
    ]);
  });

  it('기본 운동은 파일이 더 늦어도 기기 쪽을 남긴다', () => {
    const seed = exercise('seed', 1, '벤치프레스', { isCustom: false });
    const result = merge(
      data({ exercises: [seed] }),
      data({ exercises: [{ ...seed, updatedAt: at(30), name: '바뀐 이름' }] }),
    );

    expect(result.writes.exercises).toEqual([]);
  });
});

describe('mergeBackupData — 병합 후 보정', () => {
  it('AC-IO05-3: 서로 다른 id의 월요일 WeeklyPlan은 updatedAt이 늦은 1개만 남는다', () => {
    const r = routine('r1', 1);
    const device = data({ routines: [r], weeklyPlans: [plan('w-device', 25, 1, 'r1')] });
    const file = data({ routines: [r], weeklyPlans: [plan('w-file', 22, 1, 'r1')] });

    const after = applied(device, merge(device, file));

    const alive = after.weeklyPlans.filter((p) => p.deletedAt === null);
    expect(alive.map((p) => p.id)).toEqual(['w-device']);
    expect(after.weeklyPlans.find((p) => p.id === 'w-file')).toMatchObject({
      deletedAt: NOW,
      updatedAt: NOW,
    });
  });

  it('같은 measuredOn의 측정 기록 두 개를 병합하면 살아 있는 레코드가 1건이다', () => {
    const device = data({ bodyMeasurements: [measurement('m-device', 20, '2026-09-20')] });
    const file = data({ bodyMeasurements: [measurement('m-file', 22, '2026-09-20')] });

    const result = merge(device, file);
    const after = applied(device, result);

    expect(after.bodyMeasurements.filter((m) => m.deletedAt === null).map((m) => m.id)).toEqual([
      'm-file',
    ]);
    // 파일 기록 추가 1건, 기기 기록 보정 1건
    expect(result).toMatchObject({ added: 1, updated: 1 });
  });

  it('AC-IO05-6: 삭제된 루틴을 가리키는 운동 항목·WeeklyPlan은 루틴과 같은 deletedAt으로 지우고 updatedAt은 병합 시각', () => {
    const device = data({
      routines: [routine('R', 20)],
      exercises: [exercise('X', 1, '스쿼트')],
      routineExercises: [item('E1', 25, 'R', 'X', 0)],
      weeklyPlans: [plan('W', 25, 1, 'R')],
    });
    const file = data({ routines: [routine('R', 22, 22)] });

    const result = merge(device, file);

    expect(result.writes.routines).toEqual([routine('R', 22, 22)]);
    expect(result.writes.routineExercises).toEqual([
      { ...item('E1', 25, 'R', 'X', 0), deletedAt: at(22), updatedAt: NOW },
    ]);
    expect(result.writes.weeklyPlans).toEqual([
      { ...plan('W', 25, 1, 'R'), deletedAt: at(22), updatedAt: NOW },
    ]);
    expect(result).toMatchObject({ added: 0, updated: 3 });

    // 같은 파일로 다시 병합하면 바뀌는 것이 없다
    const again = merge(applied(device, result), file);
    expect(again).toMatchObject({ added: 0, updated: 0 });
  });

  it('루틴과 운동이 모두 삭제됐으면 늦은 deletedAt, 부모가 없으면 병합 시각을 쓴다', () => {
    const deletedExercise = { ...exercise('X', 24, '스쿼트'), deletedAt: at(24) };
    const device = data({
      routines: [routine('R', 22, 22)],
      exercises: [deletedExercise],
      routineExercises: [item('E1', 1, 'R', 'X', 0), item('E2', 1, 'missing', 'X', 0)],
    });

    const result = merge(device, data());

    expect(result.writes.routineExercises.map((e) => [e.id, e.deletedAt])).toEqual([
      ['E1', at(24)],
      ['E2', NOW],
    ]);
  });

  it('기본 운동을 가리키는 항목은 기기에 운동 레코드가 없어도 지우지 않는다', () => {
    const device = data({
      routines: [routine('R', 1)],
      routineExercises: [item('E1', 1, 'R', 'seed', 0)],
    });

    expect(merge(device, data(), ['seed']).writes.routineExercises).toEqual([]);
  });

  it('같은 루틴의 같은 운동 항목은 늦은 1개만 남기고 orderIndex를 0부터 다시 매긴다', () => {
    const device = data({
      routines: [routine('R', 1)],
      exercises: [exercise('A', 1, 'A'), exercise('B', 1, 'B')],
      routineExercises: [item('e-a1', 10, 'R', 'A', 0), item('e-b', 10, 'R', 'B', 2)],
    });
    const file = data({ routineExercises: [item('e-a2', 20, 'R', 'A', 1)] });

    const after = applied(device, merge(device, file));

    const alive = after.routineExercises
      .filter((e) => e.deletedAt === null)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    expect(alive.map((e) => [e.id, e.orderIndex])).toEqual([
      ['e-a2', 0],
      ['e-b', 1],
    ]);
  });

  it('AC-IO05-7: 50자 이름이 겹치면 updatedAt이 이른 기기 쪽이 앞 46자 + " (2)"가 된다', () => {
    const name = '가'.repeat(50);
    const device = data({ exercises: [exercise('device', 20, name)] });
    const file = data({ exercises: [exercise('file', 22, name)] });

    const result = merge(device, file);

    const renamed = result.writes.exercises.find((e) => e.id === 'device')!;
    expect(renamed.name).toBe(`${'가'.repeat(46)} (2)`);
    expect(renamed.name).toHaveLength(50);
    expect(renamed.updatedAt).toBe(NOW);
    expect(result.writes.exercises.find((e) => e.id === 'file')!.name).toBe(name);
  });

  it('붙인 이름이 다른 운동과 또 겹치면 다음 번호를 쓴다(대소문자·공백 무시)', () => {
    const device = data({
      exercises: [exercise('old', 10, 'Curl'), exercise('taken', 5, 'curl (2)')],
    });
    const file = data({ exercises: [exercise('new', 20, 'CURL')] });

    const result = merge(device, file);

    expect(result.writes.exercises.find((e) => e.id === 'old')!.name).toBe('Curl (3)');
  });

  it('기본 운동과 이름이 겹치면 사용자 정의 운동 이름을 바꾼다', () => {
    const device = data({ exercises: [exercise('seed', 1, '스쿼트', { isCustom: false })] });
    const file = data({ exercises: [exercise('custom', 30, '스쿼트')] });

    const result = merge(device, file);

    expect(result.writes.exercises).toEqual([
      { ...exercise('custom', 30, '스쿼트 (2)'), updatedAt: NOW },
    ]);
  });
});

describe('suffixedName (I-11)', () => {
  it('50자를 넘으면 원래 이름 뒤쪽을 자르고 끝 공백을 지운다', () => {
    expect(suffixedName('짧은 이름', 2)).toBe('짧은 이름 (2)');
    // 앞 46자가 `a×45 + 공백`이라 공백을 지운다
    expect(suffixedName(`${'a'.repeat(45)} xyz`, 2)).toBe(`${'a'.repeat(45)} (2)`);
  });

  it('서로게이트 쌍을 자르지 않고 UTF-16 길이 50자를 넘지 않는다', () => {
    const name = '💪'.repeat(25); // UTF-16 50자
    const result = suffixedName(name, 2);
    expect(result).toBe(`${'💪'.repeat(23)} (2)`);
    expect(result.length).toBeLessThanOrEqual(50);
  });
});
