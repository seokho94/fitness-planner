import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useMemo, useState } from 'react';
import { StatsService, type PeriodStats } from '@/data/statsService';
import { exerciseHistory, exerciseTrend, type StatsRange, type TrendPoint } from '@/domain/stats';
import type { UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

export interface OneRepMaxSelection {
  /** 선택한 운동. URL 값이 후보에 없으면 기본 선택(첫 후보) */
  exerciseId: UUID;
  /** 기간 안 세션 1RM, `startedAt` 오름차순 */
  trend: TrendPoint[];
}

export type StatsOverviewResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** 집계 대상 세션이 하나도 없다 (T7 4.3.2절) */
  | { status: 'empty' }
  | {
      status: 'ready';
      /** 이 결과를 만든 `?exercise=` 값. URL이 바뀐 뒤 이전 결과로 URL을 되돌리지 않게 비교한다 */
      requestedExerciseId: string | null;
      stats: PeriodStats;
      /** 1RM 후보가 없으면 `null` (T7 4.4.4절) */
      oneRepMax: OneRepMaxSelection | null;
    };

const LOADING: StatsOverviewResult = { status: 'loading' };

/**
 * S-13 통계를 구독한다(T7 4.3·4.4절). 세션 종료·수정·삭제·가져오기 후 `useLiveQuery`가 다시 계산한다.
 * `exerciseId`는 URL `?exercise=` 값이고, 후보에 없으면 기본 선택으로 계산한다.
 */
export function useStatsOverview(
  range: StatsRange,
  exerciseId: string | null,
): { result: StatsOverviewResult; retry: () => void } {
  const { exercises, sessions, sets } = useRepositories();
  const stats = useMemo(
    () => new StatsService({ exercises, sessions, sets }),
    [exercises, sessions, sets],
  );
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<StatsOverviewResult> => {
      try {
        if ((await sessions.getFirstCompletedStartedAt()) === null) return { status: 'empty' };
        const period = await stats.periodStats(range);
        const candidates = period.oneRepMaxCandidates;
        const selected =
          candidates.find((c) => c.exerciseId === exerciseId)?.exerciseId ??
          candidates[0]?.exerciseId;
        let oneRepMax: OneRepMaxSelection | null = null;
        if (selected !== undefined) {
          const records = exerciseHistory(
            selected,
            period.exercises.get(selected)?.trackingType,
            period.sessions,
            period.sets,
          );
          oneRepMax = { exerciseId: selected, trend: exerciseTrend(records, 'e1rm', period.range) };
        }
        return { status: 'ready', requestedExerciseId: exerciseId, stats: period, oneRepMax };
      } catch (error) {
        console.error('[stats] 통계 조회 실패', error);
        return { status: 'error' };
      }
    },
    [stats, sessions, range, exerciseId, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
