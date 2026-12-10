import { useState, type ReactNode } from 'react';
import { RoutineNotFoundError } from '@/domain/errors';
import { formatDayList } from '@/domain/routineFormat';
import type { DayOfWeek, Routine } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import { ConfirmDialog, notify, RETRY_LABEL } from '@/ui/components/common';
import { ROUTINE_DELETE_TEXTS as T } from './routineEditorTexts';

interface Target {
  routine: Pick<Routine, 'id' | 'name'>;
  days: DayOfWeek[];
}

export interface RoutineDelete {
  /** 메뉴 `삭제`. 배정 요일을 읽어 확인 다이얼로그를 연다 */
  requestDelete: (routine: Pick<Routine, 'id' | 'name'>) => Promise<void>;
  /** 확인 다이얼로그. 화면에 그려 둔다 */
  dialog: ReactNode;
}

/**
 * 루틴 삭제 (T5 7.1절). 확인하면 Routine·RoutineExercise·WeeklyPlan을 같은 `deletedAt`으로 지우고
 * `onDeleted`를 부른 뒤 `실행 취소` 토스트를 띄운다. 이동은 화면이 `onDeleted`에서 한다.
 */
export function useRoutineDelete(onDeleted?: () => void): RoutineDelete {
  const { routines, weeklyPlans } = useRepositories();
  const [target, setTarget] = useState<Target | null>(null);

  const requestDelete = async (routine: Pick<Routine, 'id' | 'name'>): Promise<void> => {
    let days: DayOfWeek[];
    try {
      const plans = await weeklyPlans.listForWeek();
      days = plans.filter((p) => p.routineId === routine.id).map((p) => p.dayOfWeek);
    } catch (error) {
      console.error(error);
      notify.error(T.loadFailed, {
        action: { label: RETRY_LABEL, onClick: () => requestDelete(routine) },
      });
      return;
    }
    setTarget({ routine, days });
  };

  const undo = async (id: Routine['id'], deletedAt: string): Promise<void> => {
    try {
      await routines.restore(id, deletedAt);
    } catch (error) {
      console.error(error);
      if (error instanceof RoutineNotFoundError) notify.error(T.undoMissing);
      else {
        notify.error(T.undoFailed, {
          action: { label: RETRY_LABEL, onClick: () => undo(id, deletedAt) },
        });
      }
    }
  };

  const confirm = async () => {
    if (!target) return;
    const deleted = await routines.remove(target.routine.id);
    const { deletedAt } = deleted;
    onDeleted?.();
    notify.undoable(T.deleted, () =>
      deletedAt === null ? undefined : undo(deleted.id, deletedAt),
    );
  };

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) setTarget(null);
      }}
      title={T.title}
      description={
        target ? T.description(target.routine.name, formatDayList(target.days)) : undefined
      }
      confirmLabel="삭제"
      tone="destructive"
      onConfirm={confirm}
    />
  );

  return { requestDelete, dialog };
}
