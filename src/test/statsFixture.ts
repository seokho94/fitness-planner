// T7 2.6절 계산 예시 공통 데이터. 시간대 Asia/Seoul, 오늘 2026-10-01(목).
import type { Exercise, UUID, WorkoutSession, WorkoutSet } from '../domain/types';

const SEED_AT = '2026-09-01T00:00:00.000Z';

export const STATS_TODAY = new Date('2026-10-01T03:00:00.000Z'); // 10/1(목) 12:00 KST

export const EX = {
  bench: '0193a000-0000-7000-8000-000000000001',
  squat: '0193a000-0000-7000-8000-000000000002',
  pullup: '0193a000-0000-7000-8000-000000000003',
  plank: '0193a000-0000-7000-8000-000000000004',
  /** 세션 P의 "다른 운동" (볼륨 1,400 kg) */
  press: '0193a000-0000-7000-8000-000000000005',
} as const;

export const SES = {
  P: '0193b000-0000-7000-8000-000000000001',
  A: '0193b000-0000-7000-8000-000000000002',
  B: '0193b000-0000-7000-8000-000000000003',
  C: '0193b000-0000-7000-8000-000000000004',
} as const;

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

export const STATS_EXERCISES: Exercise[] = [
  exercise(EX.bench, { name: '바벨 벤치프레스' }),
  exercise(EX.squat, { name: '바벨 백 스쿼트', primaryMuscle: 'QUADRICEPS' }),
  exercise(EX.pullup, {
    name: '풀업',
    primaryMuscle: 'BACK',
    equipment: 'BODYWEIGHT',
    trackingType: 'REPS_ONLY',
  }),
  exercise(EX.plank, {
    name: '플랭크',
    primaryMuscle: 'ABS',
    equipment: 'BODYWEIGHT',
    trackingType: 'DURATION',
  }),
  exercise(EX.press, {
    name: '덤벨 숄더 프레스',
    primaryMuscle: 'SHOULDERS',
    equipment: 'DUMBBELL',
  }),
];

export function statsSession(id: UUID, fields: Partial<WorkoutSession>): WorkoutSession {
  return {
    id,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
    deletedAt: null,
    routineId: null,
    status: 'COMPLETED',
    startedAt: SEED_AT,
    endedAt: null,
    note: '',
    restTimerEndsAt: null,
    ...fields,
  };
}

export const STATS_SESSIONS: WorkoutSession[] = [
  statsSession(SES.P, {
    startedAt: '2026-09-27T13:00:00.000Z',
    endedAt: '2026-09-27T13:55:00.000Z',
  }),
  statsSession(SES.A, {
    startedAt: '2026-09-28T10:30:00.000Z',
    endedAt: '2026-09-28T11:32:00.000Z',
  }),
  statsSession(SES.B, {
    startedAt: '2026-09-30T14:40:00.000Z',
    endedAt: '2026-09-30T15:50:00.000Z',
  }),
  statsSession(SES.C, { status: 'IN_PROGRESS', startedAt: '2026-10-01T09:00:00.000Z' }),
];

let setSeq = 0;

/** 세트 하나. 기본은 완료된 `NORMAL` 세트 */
export function statsSet(
  sessionId: UUID,
  exerciseId: UUID,
  setOrder: number,
  fields: Partial<WorkoutSet>,
): WorkoutSet {
  setSeq++;
  const session = STATS_SESSIONS.find((s) => s.id === sessionId);
  const base = session ? new Date(session.startedAt).getTime() : Date.parse(SEED_AT);
  const isCompleted = fields.isCompleted ?? true;
  return {
    id: `0193c000-0000-7000-8000-${String(setSeq).padStart(12, '0')}`,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
    deletedAt: null,
    sessionId,
    exerciseId,
    exerciseOrder: 0,
    setOrder,
    setType: 'NORMAL',
    weight: null,
    reps: null,
    durationSec: null,
    rpe: null,
    isCompleted,
    completedAt: isCompleted ? new Date(base + (setOrder + 1) * 60_000).toISOString() : null,
    ...fields,
  };
}

const wr = (weight: number, reps: number) => ({ weight, reps });

/** 2.6절 세트 표. 키는 표의 `#` */
export const STATS_SETS_BY_LABEL: Record<string, WorkoutSet> = {
  p1: statsSet(SES.P, EX.bench, 0, wr(70, 5)),
  p2: statsSet(SES.P, EX.bench, 1, wr(70, 5)),
  p3: statsSet(SES.P, EX.bench, 2, wr(70, 5)),
  pOther1: statsSet(SES.P, EX.press, 0, { ...wr(70, 10), exerciseOrder: 1 }),
  pOther2: statsSet(SES.P, EX.press, 1, { ...wr(70, 10), exerciseOrder: 1 }),
  a1: statsSet(SES.A, EX.bench, 0, { ...wr(40, 12), setType: 'WARMUP' }),
  a2: statsSet(SES.A, EX.bench, 1, wr(60, 10)),
  a3: statsSet(SES.A, EX.bench, 2, wr(60, 8)),
  a4: statsSet(SES.A, EX.bench, 3, wr(50, 15)),
  a5: statsSet(SES.A, EX.bench, 4, { ...wr(60, 6), deletedAt: '2026-09-29T00:00:00.000Z' }),
  a6: statsSet(SES.A, EX.pullup, 0, { reps: 10, exerciseOrder: 1 }),
  a7: statsSet(SES.A, EX.pullup, 1, { reps: 8, exerciseOrder: 1 }),
  a8: statsSet(SES.A, EX.plank, 0, { durationSec: 60, exerciseOrder: 2 }),
  a9: statsSet(SES.A, EX.plank, 1, { durationSec: 45, exerciseOrder: 2 }),
  b1: statsSet(SES.B, EX.squat, 0, wr(100, 5)),
  b2: statsSet(SES.B, EX.squat, 1, wr(100, 5)),
  b3: statsSet(SES.B, EX.squat, 2, wr(80, 12)),
  c1: statsSet(SES.C, EX.bench, 0, wr(70, 5)),
  c2: statsSet(SES.C, EX.bench, 1, { ...wr(70, 5), isCompleted: false }),
};

export const STATS_SETS: WorkoutSet[] = Object.values(STATS_SETS_BY_LABEL);

export const STATS_LOOKUP: ReadonlyMap<UUID, Exercise> = new Map(
  STATS_EXERCISES.map((e) => [e.id, e]),
);
