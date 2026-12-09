import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fixedClock } from '../domain/clock';
import { toLocalDate } from '../domain/date';
import {
  EX,
  SES,
  STATS_EXERCISES,
  STATS_SESSIONS,
  STATS_SETS,
  STATS_SETS_BY_LABEL as S,
  STATS_TODAY,
  statsSession,
} from '../test/statsFixture';
import { createTestDb } from '../test/db';
import type { FitnessDb } from './dexie/db';
import { DexieExerciseRepository } from './dexie/exerciseRepository';
import { DexieSessionRepository } from './dexie/sessionRepository';
import { DexieSetRepository } from './dexie/setRepository';
import { StatsService } from './statsService';

let db: FitnessDb;
let sessions: DexieSessionRepository;
let sets: DexieSetRepository;
let service: StatsService;

beforeEach(async () => {
  db = createTestDb();
  await db.exercises.bulkAdd(STATS_EXERCISES);
  await db.workoutSessions.bulkAdd(STATS_SESSIONS);
  await db.workoutSets.bulkAdd(STATS_SETS);
  sessions = new DexieSessionRepository(db);
  sets = new DexieSetRepository(db);
  service = new StatsService(
    { exercises: new DexieExerciseRepository(db), sessions, sets },
    fixedClock(STATS_TODAY),
  );
});

afterEach(() => {
  db.close();
});

describe('Repository 조회 메서드', () => {
  it('getFirstCompletedStartedAt: 진행 중·삭제된 세션은 빼고 가장 이른 시각', async () => {
    await db.workoutSessions.add(
      statsSession('deleted', {
        startedAt: '2026-01-01T00:00:00.000Z',
        deletedAt: '2026-01-02T00:00:00.000Z',
      }),
    );
    await db.workoutSessions.add(
      statsSession('progress', { status: 'IN_PROGRESS', startedAt: '2026-01-03T00:00:00.000Z' }),
    );
    expect(await sessions.getFirstCompletedStartedAt()).toBe('2026-09-27T13:00:00.000Z');
  });

  it('getFirstCompletedStartedAt: 없으면 null', async () => {
    await db.workoutSessions.clear();
    expect(await sessions.getFirstCompletedStartedAt()).toBeNull();
  });

  it('listRecentCompleted: 진행 중·삭제된 세션은 빼고 startedAt 내림차순으로 limit개', async () => {
    await db.workoutSessions.add(
      statsSession('deleted', {
        startedAt: '2026-09-30T20:00:00.000Z',
        deletedAt: '2026-10-01T00:00:00.000Z',
      }),
    );
    expect((await sessions.listRecentCompleted(2)).map((s) => s.id)).toEqual([SES.B, SES.A]);
    expect((await sessions.listRecentCompleted(10)).map((s) => s.id)).toEqual([SES.B, SES.A, SES.P]);
  });

  it('listByIds: 없는 id는 빠지고 중복은 한 번', async () => {
    const found = await sessions.listByIds([SES.A, SES.A, 'missing', SES.C]);
    expect(found.map((s) => s.id).sort()).toEqual([SES.A, SES.C].sort());
  });

  it('listBySessions: 살아 있는 세트만', async () => {
    const found = await sets.listBySessions([SES.A]);
    expect(found).toHaveLength(8); // a1~a9 중 삭제된 a5 제외
    expect(found.some((s) => s.id === S.a5!.id)).toBe(false);
    expect(await sets.listBySessions([])).toEqual([]);
  });

  it('listCompletedByExercise: 살아 있는 완료 세트를 completedAt 내림차순으로', async () => {
    const found = await sets.listCompletedByExercise(EX.bench);
    expect(found.map((s) => s.id)).toEqual(
      [S.c1, S.a4, S.a3, S.a2, S.a1, S.p3, S.p2, S.p1].map((s) => s!.id),
    );
  });
});

describe('StatsService', () => {
  it('periodStats(4w): 9/21 2,450, 9/28 3,790. 운동별 볼륨과 1RM 후보', async () => {
    const stats = await service.periodStats('4w');
    expect(stats.volume.buckets.map((b) => b.volumeKg)).toEqual([0, 0, 2450, 3790]);
    expect(stats.sessions.map((s) => s.id)).toEqual([SES.P, SES.A, SES.B]);
    expect(stats.exerciseVolumes.map((v) => [v.exerciseId, v.volumeKg])).toEqual([
      [EX.bench, 2880],
      [EX.squat, 1960],
      [EX.press, 1400],
    ]);
    expect(stats.oneRepMaxCandidates[0]?.exerciseId).toBe(EX.squat);
  });

  it('periodStats(1y): 2026-10-02 기준 월 버킷 12개(2025-11 ~ 2026-10)', async () => {
    const yearService = new StatsService(
      { exercises: new DexieExerciseRepository(db), sessions, sets },
      fixedClock('2026-10-02T03:00:00.000Z'),
    );
    const stats = await yearService.periodStats('1y');
    expect(stats.range.bucket).toBe('month');
    expect(stats.volume.buckets.map((b) => b.key)).toHaveLength(12);
    expect(toLocalDate(stats.range.start)).toBe('2025-11-01');
    expect(toLocalDate(new Date(stats.range.endExclusive.getTime() - 1))).toBe('2026-10-31');
    expect(stats.volume.buckets[10]!.volumeKg).toBe(6240);
  });

  it('periodStats(all): 첫 세션 주부터 주 버킷', async () => {
    const stats = await service.periodStats('all');
    expect(stats.volume.buckets.map((b) => [b.key, b.volumeKg])).toEqual([
      ['2026-09-21', 2450],
      ['2026-09-28', 3790],
    ]);
  });

  it('sessionWeeks: 주별 묶음과 주 볼륨', async () => {
    const groups = await service.sessionWeeks({
      from: '2026-09-20T15:00:00.000Z',
      to: '2026-10-04T15:00:00.000Z',
    });
    expect(groups.map((g) => [g.weekStart, g.sessionCount, g.volumeKg])).toEqual([
      ['2026-09-28', 2, 3790],
      ['2026-09-21', 1, 2450],
    ]);
  });

  it('exerciseStats: 벤치 기록 A, P. 삭제된 운동도 읽는다', async () => {
    await db.exercises.update(EX.bench, { deletedAt: '2026-10-01T00:00:00.000Z' });
    const { exercise, records } = await service.exerciseStats(EX.bench);
    expect(exercise?.id).toBe(EX.bench);
    expect(records.map((r) => [r.session.id, r.volumeKg, r.oneRepMax])).toEqual([
      [SES.A, 1830, 80],
      [SES.P, 1050, 70 * (1 + 5 / 30)],
    ]);
  });

  it('oneRepMaxTrend: 스쿼트 9/30 116.67, 근거 b1', async () => {
    const points = await service.oneRepMaxTrend(EX.squat, '4w');
    expect(points).toHaveLength(1);
    expect(points[0]!.localDate).toBe('2026-09-30');
    expect(points[0]!.value).toBeCloseTo(116.6667, 4);
    expect(points[0]!.basisSet?.id).toBe(S.b1!.id);
  });
});

describe('recentSessionWeeks (T7 4.1.3절)', () => {
  it('한도 안이면 전부 읽고 더 없음', async () => {
    const page = await service.recentSessionWeeks(30);
    expect(page.hasMore).toBe(false);
    expect(page.weeks.map((w) => w.items.map((i) => i.session.id))).toEqual([[SES.B, SES.A], [SES.P]]);
  });

  it('한도에서 끊긴 주는 끝까지 읽고, 이전 주가 남아 있으면 더 있음', async () => {
    const page = await service.recentSessionWeeks(1);
    expect(page.weeks.map((w) => w.items.map((i) => i.session.id))).toEqual([[SES.B, SES.A]]);
    expect(page.weeks[0]!.sessionCount).toBe(2);
    expect(page.hasMore).toBe(true);
  });
});
