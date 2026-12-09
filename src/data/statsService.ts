// 히스토리·통계 집계 서비스 (T7 2~4장). Repository로 읽고 src/domain/stats 순수 함수로 계산한다.
import type { Clock } from '../domain/clock';
import { systemClock } from '../domain/clock';
import {
  exerciseHistory,
  exerciseTrend,
  exerciseVolumes,
  groupSessionsByWeek,
  groupSetsBySession,
  monthStartOf,
  muscleSetCounts,
  oneRepMaxCandidates,
  periodVolume,
  resolveRange,
  sessionListItem,
  toStartedAtRange,
  type ExerciseSessionRecord,
  type ExerciseVolume,
  type MonthKey,
  type MuscleSetCount,
  type OneRepMaxCandidate,
  type PeriodVolume,
  type ResolvedRange,
  type SessionListItem,
  type SessionWeekGroup,
  type StatsExerciseLookup,
  type StatsRange,
  type TrendPoint,
} from '../domain/stats';
import { addMonths } from 'date-fns';
import { isAggregatedSession } from '../domain/calc';
import { parseLocalDate, sessionLocalDate, weekStartOf } from '../domain/date';
import type { Exercise, UUID, WorkoutSession, WorkoutSet } from '../domain/types';
import type { ExerciseRepository } from './repositories/exerciseRepository';
import type { SessionRepository, StartedAtRange } from './repositories/sessionRepository';
import type { SetRepository } from './repositories/setRepository';

export interface StatsRepositories {
  exercises: Pick<ExerciseRepository, 'getById'>;
  sessions: Pick<
    SessionRepository,
    'listCompleted' | 'getFirstCompletedStartedAt' | 'listByIds' | 'listRecentCompleted'
  >;
  sets: Pick<SetRepository, 'listBySessions' | 'listCompletedByExercise'>;
}

export interface PeriodStats {
  range: ResolvedRange;
  /** 기간 안 집계 대상 세션, `startedAt` 오름차순 */
  sessions: WorkoutSession[];
  /** 기간 볼륨 버킷 (S-13 C-1) */
  volume: PeriodVolume;
  /** 운동별 볼륨 순위 (S-13 #5) */
  exerciseVolumes: ExerciseVolume[];
  /** 부위별 세트 수, 13개 부위 세트 수 내림차순 (S-13 #4) */
  muscleSets: MuscleSetCount[];
  /** 1RM 카드 운동 후보. 첫 항목이 기본 선택 (S-13 #6) */
  oneRepMaxCandidates: OneRepMaxCandidate[];
  /** 세트에 나온 운동(삭제된 운동 포함) */
  exercises: ReadonlyMap<UUID, Exercise>;
  /** 화면이 운동 하나의 추이를 더 계산할 때 쓰는 세트 */
  sets: WorkoutSet[];
}

export interface SessionWeekPage {
  /** 읽은 세션의 주별 묶음 (S-11 목록) */
  weeks: SessionWeekGroup[];
  /** 마지막 주보다 이전에 집계 대상 세션이 더 있다 */
  hasMore: boolean;
}

export interface ExerciseStats {
  exercise: Exercise | undefined;
  /** 기록 목록, `startedAt` 내림차순 (S-03 #7) */
  records: ExerciseSessionRecord[];
}

/** 세트가 가리키는 운동을 삭제된 운동까지 읽는다(과거 기록 집계, T1 5장). 레코드가 없는 운동은 빠진다 */
async function loadExercises(
  repo: StatsRepositories['exercises'],
  sets: readonly WorkoutSet[],
): Promise<Map<UUID, Exercise>> {
  const ids = [...new Set(sets.map((set) => set.exerciseId))];
  const found = await Promise.all(ids.map((id) => repo.getById(id, { includeDeleted: true })));
  return new Map(found.filter((e): e is Exercise => e !== undefined).map((e) => [e.id, e]));
}

export class StatsService {
  private readonly repos: StatsRepositories;
  private readonly clock: Clock;

  constructor(repos: StatsRepositories, clock: Clock = systemClock) {
    this.repos = repos;
    this.clock = clock;
  }

  /** 기간 필터를 오늘 기준 경계로 바꾼다. `all`은 첫 집계 대상 세션을 읽는다 (T7 3.1절) */
  async resolve(range: StatsRange): Promise<ResolvedRange> {
    const first = range === 'all' ? await this.repos.sessions.getFirstCompletedStartedAt() : null;
    return resolveRange(range, this.clock.now(), first);
  }

  /** S-13 기간 통계: 기간 볼륨, 운동별 볼륨, 1RM 후보 (T7 4.3·4.4절) */
  async periodStats(range: StatsRange): Promise<PeriodStats> {
    const resolved = await this.resolve(range);
    const sessions = await this.repos.sessions.listCompleted(toStartedAtRange(resolved));
    const sets = await this.repos.sets.listBySessions(sessions.map((s) => s.id));
    const exercises = await loadExercises(this.repos.exercises, sets);
    const lookup: StatsExerciseLookup = exercises;
    return {
      range: resolved,
      sessions,
      volume: periodVolume(resolved, sessions, sets, lookup),
      exerciseVolumes: exerciseVolumes(sessions, sets, lookup),
      muscleSets: muscleSetCounts(sessions, sets, lookup),
      oneRepMaxCandidates: oneRepMaxCandidates(sessions, sets, lookup),
      exercises,
      sets,
    };
  }

  /** S-11 목록: `startedAt` 범위의 집계 대상 세션을 주별로 묶는다 (T7 4.1절) */
  async sessionWeeks(range: StartedAtRange): Promise<SessionWeekGroup[]> {
    const sessions = await this.repos.sessions.listCompleted(range);
    const sets = await this.repos.sets.listBySessions(sessions.map((s) => s.id));
    const exercises = await loadExercises(this.repos.exercises, sets);
    return groupSessionsByWeek(sessions, sets, exercises);
  }

  /** S-11 캘린더: 그 달 집계 대상 세션 항목, `startedAt` 오름차순 (T7 5.1절) */
  async monthSessions(month: MonthKey): Promise<SessionListItem[]> {
    const start = monthStartOf(month);
    const sessions = await this.repos.sessions.listCompleted({
      from: start.toISOString(),
      to: addMonths(start, 1).toISOString(),
    });
    const sets = await this.repos.sets.listBySessions(sessions.map((s) => s.id));
    const exercises = await loadExercises(this.repos.exercises, sets);
    const setsBySession = groupSetsBySession(sets);
    return sessions
      .filter(isAggregatedSession)
      .map((s) => sessionListItem(s, setsBySession.get(s.id) ?? [], exercises));
  }

  /**
   * S-11 목록의 앞쪽 묶음 (T7 4.1.3절). 최근 세션을 `limit`개 읽고, 마지막 세션이 속한 주의 남은 세션도
   * 끝까지 읽어 주 머리글의 세션 수·볼륨이 잘리지 않게 한다.
   */
  async recentSessionWeeks(limit: number): Promise<SessionWeekPage> {
    const { sessions: repo } = this.repos;
    const recent = await repo.listRecentCompleted(limit + 1);
    let sessions = recent.slice(0, limit);
    let hasMore = false;
    const last = sessions.at(-1);
    if (recent.length > limit && last) {
      const from = parseLocalDate(weekStartOf(sessionLocalDate(last))).toISOString();
      const rest = await repo.listCompleted({ from, to: last.startedAt });
      const seen = new Set(sessions.map((s) => s.id));
      sessions = [...sessions, ...rest.filter((s) => !seen.has(s.id))];
      const first = await repo.getFirstCompletedStartedAt();
      hasMore = first !== null && first < from;
    }
    const sets = await this.repos.sets.listBySessions(sessions.map((s) => s.id));
    const exercises = await loadExercises(this.repos.exercises, sets);
    return { weeks: groupSessionsByWeek(sessions, sets, exercises), hasMore };
  }

  /** S-03 운동별 히스토리 (T7 4.2절). 기록 목록은 기간과 무관하게 전체다 */
  async exerciseStats(exerciseId: UUID): Promise<ExerciseStats> {
    const [exercise, sets] = await Promise.all([
      this.repos.exercises.getById(exerciseId, { includeDeleted: true }),
      this.repos.sets.listCompletedByExercise(exerciseId),
    ]);
    const sessions = await this.repos.sessions.listByIds(sets.map((set) => set.sessionId));
    return {
      exercise,
      records: exerciseHistory(exerciseId, exercise?.trackingType, sessions, sets),
    };
  }

  /** 운동 하나의 세션 1RM 추이 (S-13 1RM 카드, S-03 추정 1RM 탭, T7 2.3절) */
  async oneRepMaxTrend(exerciseId: UUID, range: StatsRange): Promise<TrendPoint[]> {
    const [{ records }, resolved] = await Promise.all([
      this.exerciseStats(exerciseId),
      this.resolve(range),
    ]);
    return exerciseTrend(records, 'e1rm', resolved);
  }
}
