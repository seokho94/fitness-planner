import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { RoutineRepository } from '@/data/repositories/routineRepository';
import type { SessionRepository } from '@/data/repositories/sessionRepository';
import type { WorkoutSession } from '@/domain/types';
import { useRepositories } from './useRepositories';

/** 홈 배너·진행 중 세션 바·충돌 다이얼로그가 쓰는 세션 요약 (T5 6.3.2절, T6 4.7.1절) */
export interface SessionSummary {
  session: WorkoutSession;
  /** 루틴 이름(삭제된 루틴 포함). 빈 세션이거나 루틴을 찾지 못하면 `null` */
  routineName: string | null;
  completedSets: number;
  /** 살아 있는 세트 수 */
  totalSets: number;
}

export interface InProgressSummary {
  /** 복구 대상(`startedAt`이 가장 늦은 세션) */
  current: SessionSummary;
  /** 정리가 필요한 나머지 진행 중 세션(데이터 손상 시에만, T6 4.7.5절) */
  others: SessionSummary[];
}

export type InProgressSessionResult =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'none' }
  | ({ status: 'ready' } & InProgressSummary);

type SummaryRepos = { sessions: SessionRepository; routines: RoutineRepository };

async function summarize(
  { sessions, routines }: SummaryRepos,
  session: WorkoutSession,
): Promise<SessionSummary> {
  const [detail, routine] = await Promise.all([
    sessions.getDetail(session.id),
    session.routineId === null
      ? undefined
      : routines.getWithExercises(session.routineId, { includeDeleted: true }),
  ]);
  const sets = detail?.sets ?? [];
  return {
    session: detail?.session ?? session,
    routineName: routine?.routine.name ?? null,
    completedSets: sets.filter((set) => set.isCompleted).length,
    totalSets: sets.length,
  };
}

/** 진행 중 세션 요약을 한 번 읽는다. 없으면 `null`, 실패하면 던진다 */
export async function readInProgressSummary(
  repos: SummaryRepos,
): Promise<InProgressSummary | null> {
  const found = await repos.sessions.getInProgress();
  if (!found) return null;
  const [current, ...others] = await Promise.all(
    [found.session, ...found.others].map((session) => summarize(repos, session)),
  );
  return { current: current!, others };
}

const LOADING: InProgressSessionResult = { status: 'loading' };

/**
 * 진행 중 세션을 구독한다(T6 4.7절). 다른 탭에서 시작·종료해도 `useLiveQuery`로 바로 바뀐다.
 * 조회에 실패하면 `error`이고, 그동안 화면은 세션 시작을 막는다(T6 4.7.5절).
 */
export function useInProgressSession(): { result: InProgressSessionResult; retry: () => void } {
  const { sessions, routines } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<InProgressSessionResult> => {
      try {
        const summary = await readInProgressSummary({ sessions, routines });
        return summary ? { status: 'ready', ...summary } : { status: 'none' };
      } catch (error) {
        console.error('[session] 진행 중 세션 조회 실패', error);
        return { status: 'error' };
      }
    },
    [sessions, routines, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}

/** 진행 중 세션이 있는지만 구독한다(홈 탭 점 배지, IA 1.1절). 조회 실패는 없음으로 본다 */
export function useHasInProgressSession(): boolean {
  const { sessions } = useRepositories();
  return useLiveQuery(
    () =>
      sessions.getInProgress().then(
        (found) => found !== null,
        () => false,
      ),
    [sessions],
    false,
  );
}
