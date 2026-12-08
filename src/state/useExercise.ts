import { useLiveQuery } from 'dexie-react-hooks';
import type { Exercise, UUID } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type ExerciseResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** `exercise`가 없으면 그런 운동이 없다. 삭제된 운동도 돌려준다(S-03 읽기 전용, IA 2.1절) */
  | { status: 'ready'; exercise: Exercise | undefined };

const LOADING: ExerciseResult = { status: 'loading' };

/** 운동 하나를 구독한다. 다른 화면에서 고치거나 지우면 바로 바뀐다 */
export function useExercise(id: UUID): ExerciseResult {
  const { exercises } = useRepositories();
  return useLiveQuery(
    async (): Promise<ExerciseResult> => {
      try {
        return { status: 'ready', exercise: await exercises.getById(id, { includeDeleted: true }) };
      } catch (error) {
        console.error('[exercises] 운동 조회 실패', error);
        return { status: 'error' };
      }
    },
    [exercises, id],
    LOADING,
  );
}
