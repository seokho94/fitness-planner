// S-11·S-12 화면 시험 데이터. T7 2.6절 공통 데이터(src/test/statsFixture)에 루틴 이름을 붙인다.
import { vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import type { Routine, UUID, WorkoutSession } from '@/domain/types';
import { SES, STATS_EXERCISES, STATS_SESSIONS, STATS_SETS } from '@/test/statsFixture';
import { createTestDb } from '@/test/db';

const SEED_AT = '2026-09-01T00:00:00.000Z';

export const ROUTINE = {
  upperA: '0193d000-0000-7000-8000-000000000001',
  upperB: '0193d000-0000-7000-8000-000000000002',
  lowerA: '0193d000-0000-7000-8000-000000000003',
} as const;

function routine(id: UUID, name: string, deletedAt: string | null = null): Routine {
  return { id, createdAt: SEED_AT, updatedAt: SEED_AT, deletedAt, name, note: '' };
}

/** P 상체 B(삭제된 루틴), A 상체 A, B 하체 A, C 상체 A(진행 중) */
const ROUTINE_OF: Record<string, UUID> = {
  [SES.P]: ROUTINE.upperB,
  [SES.A]: ROUTINE.upperA,
  [SES.B]: ROUTINE.lowerA,
  [SES.C]: ROUTINE.upperA,
};

export const HISTORY_SESSIONS: WorkoutSession[] = STATS_SESSIONS.map((s) => ({
  ...s,
  routineId: ROUTINE_OF[s.id] ?? null,
}));

/** 루틴 3개와 운동만 넣은 DB */
export async function createHistoryDb(): Promise<FitnessDb> {
  const db = createTestDb();
  await db.exercises.bulkAdd(STATS_EXERCISES);
  await db.routines.bulkAdd([
    routine(ROUTINE.upperA, '상체 A'),
    routine(ROUTINE.upperB, '상체 B', '2026-09-29T00:00:00.000Z'),
    routine(ROUTINE.lowerA, '하체 A'),
  ]);
  return db;
}

/** 2.6절 세션 P·A·B·C와 세트를 모두 넣은 DB */
export async function createStatsHistoryDb(): Promise<FitnessDb> {
  const db = await createHistoryDb();
  await db.workoutSessions.bulkAdd(HISTORY_SESSIONS);
  await db.workoutSets.bulkAdd(STATS_SETS);
  return db;
}

/** 날짜 계산은 Date로만 한다. Date만 가짜로 두어 IndexedDB와 RTL 대기는 진짜 타이머로 돈다 */
export function freeze(at: Date) {
  vi.useFakeTimers({ toFake: ['Date'], now: at });
}
