// 부위별 세트 수 (T7 5.2절, Q-1)
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../types';
import {
  EX,
  SES,
  STATS_EXERCISES,
  STATS_LOOKUP,
  STATS_SESSIONS,
  STATS_SETS,
  statsSession,
  statsSet,
} from '../../test/statsFixture';
import { MUSCLE_GROUPS } from '../enums';
import { muscleSetCounts } from './muscle';

const thisWeek = STATS_SESSIONS.filter((s) => s.id !== SES.P);

describe('부위별 세트 수 (T7 5.2절)', () => {
  it('2.6절 이번 주: 가슴 3세트·33회, 대퇴사두 3세트·22회, 등 2세트·18회, 복근 2세트', () => {
    const result = muscleSetCounts(thisWeek, STATS_SETS, STATS_LOOKUP);
    expect(result.slice(0, 4)).toEqual([
      { muscle: 'CHEST', sets: 3, reps: 33 },
      { muscle: 'QUADRICEPS', sets: 3, reps: 22 },
      { muscle: 'BACK', sets: 2, reps: 18 },
      { muscle: 'ABS', sets: 2, reps: null },
    ]);
  });

  it('13개 부위를 모두 돌려주고, 0세트 부위는 정의 순으로 뒤에 둔다', () => {
    const result = muscleSetCounts(thisWeek, STATS_SETS, STATS_LOOKUP);
    expect(result).toHaveLength(MUSCLE_GROUPS.length);
    const zero = result.slice(4);
    expect(zero.every((m) => m.sets === 0 && m.reps === null)).toBe(true);
    expect(zero.map((m) => m.muscle)).toEqual(
      MUSCLE_GROUPS.filter((m) => !['CHEST', 'QUADRICEPS', 'BACK', 'ABS'].includes(m)),
    );
  });

  it('보조 부위는 세트 수에 들어가지 않는다 (Q-1)', () => {
    // 벤치프레스: 주 CHEST, 보조 TRICEPS·SHOULDERS / 스쿼트: 보조 GLUTES·HAMSTRINGS·ABS
    const lookup = new Map<string, Exercise>(
      STATS_EXERCISES.map((e) => {
        if (e.id === EX.bench) return [e.id, { ...e, secondaryMuscles: ['TRICEPS', 'SHOULDERS'] }];
        if (e.id === EX.squat)
          return [e.id, { ...e, secondaryMuscles: ['GLUTES', 'HAMSTRINGS', 'ABS'] }];
        return [e.id, e];
      }),
    );
    const session = statsSession('s', { startedAt: '2026-09-29T10:00:00.000Z' });
    const sets = Array.from({ length: 4 }, (_, i) =>
      statsSet('s', EX.bench, i, { weight: 60, reps: 8 }),
    );

    const result = muscleSetCounts([session], sets, lookup);
    const of = (m: string) => result.find((r) => r.muscle === m)!;
    expect(of('CHEST')).toEqual({ muscle: 'CHEST', sets: 4, reps: 32 });
    expect(of('TRICEPS').sets).toBe(0);
    expect(of('SHOULDERS').sets).toBe(0);

    const week = muscleSetCounts(thisWeek, STATS_SETS, lookup);
    const weekOf = (m: string) => week.find((r) => r.muscle === m)!;
    expect(weekOf('TRICEPS').sets).toBe(0);
    expect(weekOf('SHOULDERS').sets).toBe(0);
    expect(weekOf('GLUTES').sets).toBe(0);
    expect(weekOf('HAMSTRINGS').sets).toBe(0);
    // 복근은 플랭크(주 부위) 2세트뿐, 스쿼트 보조 부위로 더해지지 않는다
    expect(weekOf('ABS').sets).toBe(2);
  });

  it('워밍업·삭제·미완료·진행 중 세션 세트는 세지 않는다', () => {
    const result = muscleSetCounts(STATS_SESSIONS, STATS_SETS, STATS_LOOKUP);
    // 가슴: P 3세트 + A a2~a4 3세트. a1(WARMUP), a5(삭제), C의 c1·c2는 빠진다
    expect(result.find((r) => r.muscle === 'CHEST')).toEqual({
      muscle: 'CHEST',
      sets: 6,
      reps: 15 + 33,
    });
  });
});
