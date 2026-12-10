import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { Exercise } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type ExerciseListResult =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; exercises: Exercise[] };

const LOADING: ExerciseListResult = { status: 'loading' };

/**
 * 살아 있는 운동 전체를 이름 가나다순으로 구독한다(T3 2.3절).
 * 조회가 실패하면 렌더 중에 던지지 않고 `error`를 돌려준다. `retry`는 다시 구독한다.
 */
export function useExerciseList(): { result: ExerciseListResult; retry: () => void } {
  const { exercises } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<ExerciseListResult> => {
      try {
        return { status: 'ready', exercises: await exercises.list() };
      } catch (error) {
        console.error('[exercises] 목록 조회 실패', error);
        return { status: 'error' };
      }
    },
    [exercises, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
