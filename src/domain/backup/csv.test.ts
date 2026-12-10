import { describe, expect, it } from 'vitest';
import { statsSession, statsSet, STATS_EXERCISES, EX } from '@/test/statsFixture';
import type { BodyMeasurement } from '../types';
import {
  buildBodyCsvRows,
  buildSetCsvRows,
  CSV_BOM,
  escapeCsvField,
  roundCalculated,
  SET_CSV_COLUMNS,
  toCsv,
} from './csv';
import { csvFileName } from './fileName';

const SESSION = '0193d000-0000-7000-8000-000000000001';

function measurement(fields: Partial<BodyMeasurement>): BodyMeasurement {
  return {
    id: '0193e000-0000-7000-8000-000000000001',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    deletedAt: null,
    measuredOn: '2026-09-24',
    weightKg: 72.4,
    bodyFatPercent: null,
    skeletalMuscleKg: null,
    note: '',
    ...fields,
  };
}

describe('CSV 형식 (T9 6.1절)', () => {
  it('쉼표·따옴표·줄바꿈이 있는 값만 따옴표로 감싸고 따옴표는 두 번 쓴다', () => {
    expect(escapeCsvField('벤치프레스')).toBe('벤치프레스');
    expect(escapeCsvField('프레스, 인클라인')).toBe('"프레스, 인클라인"');
    expect(escapeCsvField('"하드" 컬')).toBe('"""하드"" 컬"');
    expect(escapeCsvField('첫 줄\n둘째 줄')).toBe('"첫 줄\n둘째 줄"');
  });

  it('BOM으로 시작하고 CRLF로 줄을 나누며 값 없음은 빈 칸이다', () => {
    const csv = toCsv(['a', 'b'] as const, [{ a: 61.25, b: null }]);

    expect(csv.startsWith(CSV_BOM)).toBe(true);
    expect(csv).toBe(`${CSV_BOM}a,b\r\n61.25,\r\n`);
  });

  it('계산 열은 소수 둘째 자리로 반올림하고 끝의 0을 쓰지 않는다 (I-15)', () => {
    expect(roundCalculated(72.35 * 3)).toBe(217.05);
    expect(roundCalculated(61.25 * 3)).toBe(183.75);
    expect(roundCalculated(60 * 10)).toBe(600);
    expect(roundCalculated((72.4 * 18.5) / 100)).toBe(13.39);
  });

  it('파일명은 로컬 시간대 YYYYMMDD-HHmmss (T9 2.4절)', () => {
    const at = new Date('2026-09-24T12:10:00.000Z');
    expect(csvFileName('sets', at)).toBe('fitness-planner-sets-20260924-211000.csv');
    expect(csvFileName('body', at)).toBe('fitness-planner-body-20260924-211000.csv');
  });
});

describe('buildSetCsvRows', () => {
  const session = statsSession(SESSION, {
    startedAt: '2026-09-24T11:00:00.000Z',
    endedAt: '2026-09-24T12:00:00.000Z',
  });

  it('저장된 순서 값이 0부터거나 소수여도 운동·세트 순서를 1부터 매긴다', () => {
    const rows = buildSetCsvRows({
      sessions: [session],
      sets: [
        statsSet(SESSION, EX.squat, 0, { exerciseOrder: 1, weight: 100, reps: 5 }),
        statsSet(SESSION, EX.bench, 1, { exerciseOrder: 0, weight: 60, reps: 10 }),
        statsSet(SESSION, EX.bench, -0.5, { exerciseOrder: 0, weight: 40, reps: 10 }),
      ],
      exercises: STATS_EXERCISES,
      routines: [],
    });

    expect(rows.map((r) => [r.exercise_name, r.exercise_order, r.set_order, r.weight_kg])).toEqual([
      ['바벨 벤치프레스', 1, 1, 40],
      ['바벨 벤치프레스', 1, 2, 60],
      ['바벨 백 스쿼트', 2, 1, 100],
    ]);
    expect(rows[0]).toMatchObject({
      date: '2026-09-24',
      session_started_at: '2026-09-24 20:00',
      routine_name: '',
      primary_muscle: 'CHEST',
      tracking_type: 'WEIGHT_REPS',
      set_type: 'NORMAL',
      volume_kg: 400,
    });
  });

  it('REPS_ONLY·DURATION 세트는 volume_kg가 빈 칸이다', () => {
    const rows = buildSetCsvRows({
      sessions: [session],
      sets: [
        statsSet(SESSION, EX.pullup, 0, { exerciseOrder: 0, reps: 8 }),
        statsSet(SESSION, EX.plank, 0, { exerciseOrder: 1, durationSec: 60 }),
      ],
      exercises: STATS_EXERCISES,
      routines: [],
    });
    const csv = toCsv(SET_CSV_COLUMNS, rows);

    expect(rows.map((r) => r.volume_kg)).toEqual([null, null]);
    expect(csv).toContain(',풀업,BACK,REPS_ONLY,1,1,NORMAL,,8,,,\r\n');
    expect(csv).toContain(',플랭크,ABS,DURATION,2,1,NORMAL,,,60,,\r\n');
  });
});

describe('buildBodyCsvRows', () => {
  it('체지방률이 없으면 body_fat_kg가 빈 칸이고 soft delete된 기록은 빠진다', () => {
    const rows = buildBodyCsvRows([
      measurement({ id: 'b', measuredOn: '2026-09-25', weightKg: 72 }),
      measurement({ id: 'a', measuredOn: '2026-09-24', deletedAt: '2026-09-26T00:00:00.000Z' }),
    ]);

    expect(rows).toEqual([
      {
        measured_on: '2026-09-25',
        weight_kg: 72,
        body_fat_percent: null,
        skeletal_muscle_kg: null,
        body_fat_kg: null,
        note: '',
      },
    ]);
  });
});
