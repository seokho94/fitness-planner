import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ExerciseUsage } from '@/data/repositories/exerciseRepository';
import { DuplicateExerciseNameError, ExerciseInUseError } from '@/domain/errors';
import type { Exercise } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import { ConfirmDialog, notify, RETRY_LABEL } from '@/ui/components/common';
import { deleteDescription, EXERCISE_TEXTS as T } from './exerciseTexts';

export interface ExerciseDelete {
  /** 헤더 메뉴 `삭제`. 진행 중 세션에서 쓰면 토스트, 아니면 확인 다이얼로그를 연다 */
  requestDelete: () => Promise<void>;
  /** 확인 다이얼로그. 화면에 그려 둔다 */
  dialog: ReactNode;
}

/**
 * 사용자 정의 운동 삭제 (T3 7.3·7.4절). 삭제가 끝나면 `onDeleted`를 부르고 `실행 취소` 토스트를 띄운다.
 * 이동(`/exercises`로 replace)은 화면이 `onDeleted`에서 한다. S-04는 저장하지 않은 변경 확인을 건너뛰어야 하기 때문이다.
 */
export function useExerciseDelete(exercise: Exercise, onDeleted: () => void): ExerciseDelete {
  const { exercises } = useRepositories();
  const navigate = useNavigate();
  const [usage, setUsage] = useState<ExerciseUsage | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>();

  const requestDelete = async (): Promise<void> => {
    let next: ExerciseUsage;
    try {
      next = await exercises.getUsage(exercise.id);
    } catch (error) {
      console.error(error);
      notify.error(T.usageFailed, { action: { label: RETRY_LABEL, onClick: requestDelete } });
      return;
    }
    // 진행 중 세션에서 쓰는 운동은 다이얼로그 없이 알린다(T3 7.4.3절).
    if (next.inUse) {
      notify.error(T.inUse, {
        action: { label: T.toSession, onClick: () => void navigate('/workout') },
      });
      return;
    }
    setErrorMessage(undefined);
    setUsage(next);
  };

  const undo = async (deleted: Exercise, deletedAt: string): Promise<void> => {
    try {
      await exercises.restore(deleted.id, deletedAt);
    } catch (error) {
      console.error(error);
      if (error instanceof DuplicateExerciseNameError) {
        notify.error(error.message);
      } else {
        notify.error(T.undoFailed, {
          action: { label: RETRY_LABEL, onClick: () => undo(deleted, deletedAt) },
        });
      }
    }
  };

  const confirm = async () => {
    let deleted: Exercise;
    try {
      deleted = await exercises.remove(exercise.id);
    } catch (error) {
      // 다이얼로그를 연 뒤 진행 중 세션이 생긴 경우(T3 7.6절). 그 밖의 실패는 기본 문구.
      setErrorMessage(error instanceof ExerciseInUseError ? T.inUse : undefined);
      throw error;
    }
    const { deletedAt } = deleted;
    onDeleted();
    notify.undoable(T.deleted(deleted.name), () =>
      deletedAt === null ? undefined : undo(deleted, deletedAt),
    );
  };

  const dialog = (
    <ConfirmDialog
      open={usage !== null}
      onOpenChange={(open) => {
        if (!open) setUsage(null);
      }}
      title={T.deleteTitle(exercise.name)}
      description={usage ? deleteDescription(usage) : undefined}
      confirmLabel="삭제"
      tone="destructive"
      onConfirm={confirm}
      errorMessage={errorMessage}
    />
  );

  return { requestDelete, dialog };
}
