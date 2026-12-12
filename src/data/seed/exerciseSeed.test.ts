import { describe, expect, it } from 'vitest';
import { MAX_SECONDARY_MUSCLES, SETTINGS_ID } from '../../domain/constants';
import { EQUIPMENTS, MUSCLE_GROUPS, TRACKING_TYPES } from '../../domain/enums';
import {
  isValidExerciseName,
  normalizeName,
  sanitizeExerciseName,
} from '../../domain/exerciseName';
import { ExerciseSchema } from '../../domain/schemas';
import { EXERCISE_SEED, seedExercises } from './exerciseSeed';

const rows = EXERCISE_SEED.exercises;
const exercises = seedExercises();

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SEED_ID = /^0192a000-0000-7000-8000-(\d{12})$/;

function countBy<T extends string>(values: readonly T[]): Map<T, number> {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

describe('기본 운동 시드 v1 (T4 6장, T3 3.3절)', () => {
  it('141개이고 T4 1장 개수와 같다', () => {
    expect(rows).toHaveLength(141);
  });

  it('기록 유형별 WEIGHT_REPS 95, REPS_ONLY 29, DURATION 17', () => {
    const counts = countBy(rows.map((r) => r.trackingType));
    expect(Object.fromEntries(counts)).toEqual({ WEIGHT_REPS: 95, REPS_ONLY: 29, DURATION: 17 });
  });

  it('8개 장비 모두 1개 이상이고 개수가 T4 1장과 같다', () => {
    const counts = countBy(rows.map((r) => r.equipment));
    for (const equipment of EQUIPMENTS) expect(counts.get(equipment) ?? 0).toBeGreaterThan(0);
    expect(Object.fromEntries(counts)).toEqual({
      BARBELL: 27,
      DUMBBELL: 24,
      MACHINE: 36,
      CABLE: 13,
      KETTLEBELL: 2,
      BODYWEIGHT: 31,
      BAND: 3,
      OTHER: 5,
    });
  });

  it('13개 부위 모두 2개 이상이다', () => {
    const counts = countBy(rows.map((r) => r.primaryMuscle));
    for (const muscle of MUSCLE_GROUPS) expect(counts.get(muscle) ?? 0).toBeGreaterThanOrEqual(2);
  });

  it('부위·장비·기록 유형이 열거값 안에 있다', () => {
    for (const row of rows) {
      expect(MUSCLE_GROUPS).toContain(row.primaryMuscle);
      expect(EQUIPMENTS).toContain(row.equipment);
      expect(TRACKING_TYPES).toContain(row.trackingType);
      for (const muscle of row.secondaryMuscles) expect(MUSCLE_GROUPS).toContain(muscle);
    }
  });

  it('보조 부위는 5개 이하, 중복 없음, 주 부위를 포함하지 않는다', () => {
    for (const row of rows) {
      expect(row.secondaryMuscles.length).toBeLessThanOrEqual(MAX_SECONDARY_MUSCLES);
      expect(new Set(row.secondaryMuscles).size).toBe(row.secondaryMuscles.length);
      expect(row.secondaryMuscles).not.toContain(row.primaryMuscle);
    }
  });

  it('CARDIO 11개는 모두 DURATION이다', () => {
    const cardio = rows.filter((r) => r.primaryMuscle === 'CARDIO');
    expect(cardio).toHaveLength(11);
    for (const row of cardio) expect(row.trackingType).toBe('DURATION');
  });

  it('이름은 가공 결과와 같고 1~50자이며 공백·대소문자를 무시해도 겹치지 않는다', () => {
    for (const row of rows) {
      expect(sanitizeExerciseName(row.name)).toBe(row.name);
      expect(isValidExerciseName(row.name)).toBe(true);
    }
    expect(new Set(rows.map((r) => normalizeName(r.name))).size).toBe(rows.length);
  });

  it('code는 대문자 스네이크이고 겹치지 않는다', () => {
    for (const row of rows) expect(row.code).toMatch(/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/);
    expect(new Set(rows.map((r) => r.code)).size).toBe(rows.length);
  });

  it('id는 소문자 UUID v7 형식이고 겹치지 않는다', () => {
    for (const row of rows) expect(row.id).toMatch(UUID_V7);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });

  it('id 끝 12자리는 1~141 번호이고 #0(SETTINGS_ID)은 쓰지 않는다', () => {
    const numbers = rows.map((r) => Number(SEED_ID.exec(r.id)?.[1]));
    const expected = Array.from({ length: 141 }, (_, i) => i + 1);
    expect([...numbers].sort((a, b) => a - b)).toEqual(expected);
    expect(rows.map((r) => r.id)).not.toContain(SETTINGS_ID);
  });

  it('저장 형태: isCustom=false, 시드 고정 createdAt·updatedAt, deletedAt=null, code·nameEn 없음', () => {
    expect(EXERCISE_SEED.seededAt).toBe('2026-10-01T00:00:00.000Z');
    for (const exercise of exercises) {
      expect(exercise).toMatchObject({
        isCustom: false,
        createdAt: EXERCISE_SEED.seededAt,
        updatedAt: EXERCISE_SEED.seededAt,
        deletedAt: null,
      });
      expect(exercise).not.toHaveProperty('code');
      expect(exercise).not.toHaveProperty('nameEn');
      expect(ExerciseSchema.safeParse(exercise).success).toBe(true);
    }
  });

  it('T4 표의 대표 행과 같다', () => {
    const byId = new Map(exercises.map((e) => [e.id, e]));
    expect(byId.get('0192a000-0000-7000-8000-000000000001')).toMatchObject({
      name: '바벨 벤치프레스',
      primaryMuscle: 'CHEST',
      secondaryMuscles: ['TRICEPS', 'SHOULDERS'],
      equipment: 'BARBELL',
      trackingType: 'WEIGHT_REPS',
    });
    expect(byId.get('0192a000-0000-7000-8000-000000000128')).toMatchObject({
      name: '트레드밀 러닝',
      primaryMuscle: 'CARDIO',
      equipment: 'MACHINE',
      trackingType: 'DURATION',
    });
    expect(byId.get('0192a000-0000-7000-8000-000000000141')).toMatchObject({
      name: '밴드 래터럴 워크',
      primaryMuscle: 'GLUTES',
      secondaryMuscles: [],
      equipment: 'BAND',
      trackingType: 'REPS_ONLY',
    });
  });
});
