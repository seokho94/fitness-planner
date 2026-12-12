// T7 2.6절 공통 데이터 검산
import { describe, expect, it } from 'vitest';
import {
  EX,
  SES,
  STATS_LOOKUP,
  STATS_SESSIONS,
  STATS_SETS,
  STATS_SETS_BY_LABEL as S,
  STATS_TODAY,
  statsSession,
  statsSet,
} from '../../test/statsFixture';
import {
  exerciseHistory,
  exerciseTrend,
  exerciseVolumes,
  groupSessionsByWeek,
  isInRange,
  oneRepMaxCandidates,
  parseExerciseMetric,
  periodVolume,
  resolveRange,
  sessionVolume,
  trendSummary,
} from './index';

const session = (id: string) => STATS_SESSIONS.find((s) => s.id === id)!;

describe('세션 볼륨 (T7 2.2절)', () => {
  it('2.6절: P 2,450 / A 1,830 / B 1,960', () => {
    expect(sessionVolume(session(SES.P), STATS_SETS, STATS_LOOKUP)).toBe(2450);
    expect(sessionVolume(session(SES.A), STATS_SETS, STATS_LOOKUP)).toBe(1830);
    expect(sessionVolume(session(SES.B), STATS_SETS, STATS_LOOKUP)).toBe(1960);
  });

  it('WARMUP(a1)과 삭제된 세트(a5)는 빠지고 12회 초과(a4)는 들어간다', () => {
    const withoutExcluded = STATS_SETS.filter((s) => s !== S.a1 && s !== S.a5);
    expect(sessionVolume(session(SES.A), withoutExcluded, STATS_LOOKUP)).toBe(1830);
    const withoutA4 = STATS_SETS.filter((s) => s !== S.a4);
    expect(sessionVolume(session(SES.A), withoutA4, STATS_LOOKUP)).toBe(1080);
  });

  it('진행 중 세션은 집계하지 않는다', () => {
    expect(sessionVolume(session(SES.C), STATS_SETS, STATS_LOOKUP)).toBeNull();
  });

  it('0kg 세트만 있으면 0, WEIGHT_REPS 세트가 없으면 null', () => {
    const zero = statsSession('zero', { startedAt: '2026-09-29T10:00:00.000Z' });
    const zeroSets = [statsSet('zero', EX.bench, 0, { weight: 0, reps: 10 })];
    expect(sessionVolume(zero, zeroSets, STATS_LOOKUP)).toBe(0);

    const bodyweight = statsSession('bw', { startedAt: '2026-09-29T10:00:00.000Z' });
    const bwSets = [
      statsSet('bw', EX.pullup, 0, { reps: 10 }),
      statsSet('bw', EX.plank, 0, { durationSec: 60 }),
    ];
    expect(sessionVolume(bodyweight, bwSets, STATS_LOOKUP)).toBeNull();
  });

  it('WARMUP·삭제된 WEIGHT_REPS 세트만 있으면 null', () => {
    const s = statsSession('w', { startedAt: '2026-09-29T10:00:00.000Z' });
    const sets = [
      statsSet('w', EX.bench, 0, { weight: 40, reps: 12, setType: 'WARMUP' }),
      statsSet('w', EX.bench, 1, { weight: 60, reps: 6, deletedAt: '2026-09-30T00:00:00.000Z' }),
    ];
    expect(sessionVolume(s, sets, STATS_LOOKUP)).toBeNull();
  });
});

describe('기간 볼륨 (T7 4.3.3절)', () => {
  it('4w: 9/7 0, 9/14 0, 9/21 2,450, 9/28 3,790', () => {
    const r = resolveRange('4w', STATS_TODAY);
    const v = periodVolume(r, STATS_SESSIONS, STATS_SETS, STATS_LOOKUP);
    expect(v.buckets).toEqual([
      { key: '2026-09-07', volumeKg: 0, sessionCount: 0 },
      { key: '2026-09-14', volumeKg: 0, sessionCount: 0 },
      { key: '2026-09-21', volumeKg: 2450, sessionCount: 1 },
      { key: '2026-09-28', volumeKg: 3790, sessionCount: 2 },
    ]);
    expect(v.totalKg).toBe(6240);
    expect(v.sessionCount).toBe(3);
    expect(v.hasWeightReps).toBe(true);
    // 지난주 대비
    expect(v.buckets[3]!.volumeKg - v.buckets[2]!.volumeKg).toBe(1340);
  });

  it('1y: 월 버킷 12개, 9월에 P·A·B 6,240', () => {
    const r = resolveRange('1y', STATS_TODAY);
    const v = periodVolume(r, STATS_SESSIONS, STATS_SETS, STATS_LOOKUP);
    expect(v.buckets).toHaveLength(12);
    expect(v.buckets[10]).toEqual({ key: '2026-09-01', volumeKg: 6240, sessionCount: 3 });
    expect(v.buckets[11]).toEqual({ key: '2026-10-01', volumeKg: 0, sessionCount: 0 });
  });

  it('중량 운동이 없는 기간은 hasWeightReps=false, 버킷은 0', () => {
    const s = statsSession('bw', { startedAt: '2026-09-29T10:00:00.000Z' });
    const sets = [statsSet('bw', EX.pullup, 0, { reps: 10 })];
    const v = periodVolume(resolveRange('4w', STATS_TODAY), [s], sets, STATS_LOOKUP);
    expect(v.hasWeightReps).toBe(false);
    expect(v.sessionCount).toBe(1);
    expect(v.buckets.map((b) => b.volumeKg)).toEqual([0, 0, 0, 0]);
  });
});

describe('운동별 볼륨 (T7 4.3.3절)', () => {
  it('4w: 벤치 2,880, 스쿼트 1,960, 그다음 P의 다른 운동. 풀업·플랭크 없음', () => {
    expect(exerciseVolumes(STATS_SESSIONS, STATS_SETS, STATS_LOOKUP)).toEqual([
      { exerciseId: EX.bench, volumeKg: 2880 },
      { exerciseId: EX.squat, volumeKg: 1960 },
      { exerciseId: EX.press, volumeKg: 1400 },
    ]);
  });

  it('이번 주: 스쿼트 1,960, 벤치 1,830', () => {
    const thisWeek = STATS_SESSIONS.filter((s) => s.id !== SES.P);
    expect(exerciseVolumes(thisWeek, STATS_SETS, STATS_LOOKUP).map((v) => v.exerciseId)).toEqual([
      EX.squat,
      EX.bench,
    ]);
  });

  it('볼륨 0인 운동은 빼고, 동률은 이름순', () => {
    const s = statsSession('t', { startedAt: '2026-09-29T10:00:00.000Z' });
    const sets = [
      statsSet('t', EX.squat, 0, { weight: 10, reps: 10 }), // 바벨 백 스쿼트
      statsSet('t', EX.bench, 0, { weight: 10, reps: 10 }), // 바벨 벤치프레스
      statsSet('t', EX.press, 0, { weight: 0, reps: 10 }),
    ];
    expect(exerciseVolumes([s], sets, STATS_LOOKUP).map((v) => v.exerciseId)).toEqual([
      EX.squat,
      EX.bench,
    ]);
  });
});

describe('세션 목록 주별 묶음 (T7 4.1절)', () => {
  it('이번 주 B·A(3,790 kg, 2회), 지난주 P(2,450 kg, 1회). C는 없다', () => {
    const groups = groupSessionsByWeek(STATS_SESSIONS, STATS_SETS, STATS_LOOKUP);
    expect(
      groups.map((g) => [
        g.weekStart,
        g.items.map((i) => i.session.id),
        g.sessionCount,
        g.volumeKg,
      ]),
    ).toEqual([
      ['2026-09-28', [SES.B, SES.A], 2, 3790],
      ['2026-09-21', [SES.P], 1, 2450],
    ]);
  });

  it('세션 항목: A는 1,830 kg, 운동 3개, 7세트. B는 9/30, 1시간 10분', () => {
    const [thisWeek] = groupSessionsByWeek(STATS_SESSIONS, STATS_SETS, STATS_LOOKUP);
    const [b, a] = thisWeek!.items;
    expect(a).toMatchObject({
      localDate: '2026-09-28',
      volumeKg: 1830,
      exerciseCount: 3,
      setCount: 7,
    });
    expect(b).toMatchObject({ localDate: '2026-09-30', volumeKg: 1960, durationSec: 70 * 60 });
  });

  it('UTC 일요일이 로컬 월요일이면 다음 주에 묶인다', () => {
    const s = statsSession('mon', { startedAt: '2026-10-04T22:30:00.000Z' });
    const [group] = groupSessionsByWeek([s], [], STATS_LOOKUP);
    expect(group).toMatchObject({ weekStart: '2026-10-05', items: [{ localDate: '2026-10-05' }] });
  });

  it('주 볼륨은 WEIGHT_REPS 세트가 없을 때만 null, 0kg만 있으면 0 (I-24)', () => {
    const bw = statsSession('bw', { startedAt: '2026-09-29T10:00:00.000Z' });
    const zero = statsSession('zero', { startedAt: '2026-09-22T10:00:00.000Z' });
    const sets = [
      statsSet('bw', EX.pullup, 0, { reps: 10 }),
      statsSet('zero', EX.bench, 0, { weight: 0, reps: 10 }),
      statsSet('zero', EX.pullup, 0, { reps: 10 }),
    ];
    const groups = groupSessionsByWeek([bw, zero], sets, STATS_LOOKUP);
    expect(groups.map((g) => [g.weekStart, g.volumeKg])).toEqual([
      ['2026-09-28', null],
      ['2026-09-21', 0],
    ]);
    expect(groups[0]!.items[0]!.volumeKg).toBeNull();
  });

  it('볼륨 없는 세션과 있는 세션이 같은 주면 있는 세션 합', () => {
    const bw = statsSession('bw', { startedAt: '2026-09-29T10:00:00.000Z' });
    const sets = [statsSet('bw', EX.pullup, 0, { reps: 10 }), ...STATS_SETS];
    const [thisWeek] = groupSessionsByWeek([...STATS_SESSIONS, bw], sets, STATS_LOOKUP);
    expect(thisWeek).toMatchObject({ sessionCount: 3, volumeKg: 3790 });
  });
});

describe('운동별 히스토리 (T7 4.2절)', () => {
  it('벤치: A, P 순이고 C는 없다. a5는 빠지고 a1은 집계 제외로 남는다', () => {
    const records = exerciseHistory(EX.bench, 'WEIGHT_REPS', STATS_SESSIONS, STATS_SETS);
    expect(records.map((r) => r.session.id)).toEqual([SES.A, SES.P]);
    const a = records[0]!;
    expect(a.sets.map((row) => [row.set.id, row.countable, row.oneRepMax])).toEqual([
      [S.a1!.id, false, null],
      [S.a2!.id, true, 80],
      [S.a3!.id, true, 76],
      [S.a4!.id, true, null],
    ]);
    expect(a).toMatchObject({ volumeKg: 1830, oneRepMax: 80, oneRepMaxSet: S.a2 });
    expect(records[1]!.volumeKg).toBe(1050);
    expect(records[1]!.oneRepMax).toBeCloseTo(81.6667, 4);
  });

  it('스쿼트 B: 세션 1RM 116.67, 근거 세트는 setOrder가 작은 b1, b3은 112', () => {
    const [b] = exerciseHistory(EX.squat, 'WEIGHT_REPS', STATS_SESSIONS, STATS_SETS);
    expect(b!.oneRepMax).toBeCloseTo(116.6667, 4);
    expect(b!.oneRepMaxSet).toBe(S.b1);
    expect(b!.sets[2]!.oneRepMax).toBeCloseTo(112, 10);
  });

  it('풀업 A: 최고 10회, 총 18회. 볼륨·1RM 없음', () => {
    const [a] = exerciseHistory(EX.pullup, 'REPS_ONLY', STATS_SESSIONS, STATS_SETS);
    expect(a).toMatchObject({ maxReps: 10, totalReps: 18, volumeKg: null, oneRepMax: null });
  });

  it('플랭크 A: 최장 60초, 총 105초', () => {
    const [a] = exerciseHistory(EX.plank, 'DURATION', STATS_SESSIONS, STATS_SETS);
    expect(a).toMatchObject({ maxDurationSec: 60, totalDurationSec: 105, maxReps: null });
  });

  it('추이: 벤치 1RM 점 P 81.67, A 80. 최근 80, 기간 최고 81.67', () => {
    const records = exerciseHistory(EX.bench, 'WEIGHT_REPS', STATS_SESSIONS, STATS_SETS);
    const points = exerciseTrend(records, 'e1rm', resolveRange('4w', STATS_TODAY));
    expect(points.map((p) => [p.localDate, p.basisSet?.id])).toEqual([
      ['2026-09-27', S.p1!.id],
      ['2026-09-28', S.a2!.id],
    ]);
    const summary = trendSummary(points);
    expect(summary.latest).toBe(80);
    expect(summary.best).toBeCloseTo(81.6667, 4);

    const volume = trendSummary(exerciseTrend(records, 'volume'));
    expect(volume).toMatchObject({ latest: 1830, total: 2880 });
  });

  it('추이: 풀업 maxReps 10, totalReps 18 / 플랭크 maxDuration 60, totalDuration 105', () => {
    const pullup = exerciseHistory(EX.pullup, 'REPS_ONLY', STATS_SESSIONS, STATS_SETS);
    expect(exerciseTrend(pullup, 'maxReps').map((p) => p.value)).toEqual([10]);
    expect(exerciseTrend(pullup, 'totalReps').map((p) => p.value)).toEqual([18]);
    const plank = exerciseHistory(EX.plank, 'DURATION', STATS_SESSIONS, STATS_SETS);
    expect(exerciseTrend(plank, 'maxDuration').map((p) => p.value)).toEqual([60]);
    expect(exerciseTrend(plank, 'totalDuration').map((p) => p.value)).toEqual([105]);
  });

  it('1RM 대상 세트가 없는 세션은 점이 없다(모두 12회 초과)', () => {
    const s = statsSession('ext', { startedAt: '2026-09-29T10:00:00.000Z' });
    const sets = [
      statsSet('ext', EX.bench, 0, { weight: 40, reps: 15 }),
      statsSet('ext', EX.bench, 1, { weight: 40, reps: 15 }),
    ];
    const records = exerciseHistory(EX.bench, 'WEIGHT_REPS', [s], sets);
    expect(exerciseTrend(records, 'e1rm')).toEqual([]);
    expect(exerciseTrend(records, 'volume').map((p) => p.value)).toEqual([1200]);
  });

  it('기간 밖 세션은 추이에서 빠진다', () => {
    const records = exerciseHistory(EX.bench, 'WEIGHT_REPS', STATS_SESSIONS, STATS_SETS);
    const r = resolveRange('4w', new Date('2026-11-30T03:00:00.000Z'));
    expect(records.some((rec) => isInRange(rec.session.startedAt, r))).toBe(false);
    expect(exerciseTrend(records, 'e1rm', r)).toEqual([]);
  });
});

describe('1RM 후보 (T7 4.4.1절)', () => {
  it('최근 기록 순: 스쿼트(B), 벤치(A), 숄더 프레스(P). 풀업·플랭크 없음', () => {
    expect(
      oneRepMaxCandidates(STATS_SESSIONS, STATS_SETS, STATS_LOOKUP).map((c) => c.exerciseId),
    ).toEqual([EX.squat, EX.bench, EX.press]);
  });

  it('진행 중 세션 C의 벤치는 후보 시각에 들어가지 않는다', () => {
    const bench = oneRepMaxCandidates(STATS_SESSIONS, STATS_SETS, STATS_LOOKUP).find(
      (c) => c.exerciseId === EX.bench,
    );
    expect(bench?.lastStartedAt).toBe(session(SES.A).startedAt);
  });
});

describe('parseExerciseMetric (T7 4.2.2절)', () => {
  it('유형과 맞지 않으면 기본 지표', () => {
    expect(parseExerciseMetric('e1rm', 'REPS_ONLY')).toBe('maxReps');
    expect(parseExerciseMetric('volume', 'WEIGHT_REPS')).toBe('volume');
    expect(parseExerciseMetric(null, 'DURATION')).toBe('maxDuration');
  });
});
