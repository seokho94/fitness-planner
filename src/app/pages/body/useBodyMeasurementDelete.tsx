import { useState, type ReactNode } from 'react';
import { DuplicateMeasuredOnError } from '@/domain/errors';
import { formatBodyKg } from '@/domain/format';
import type { BodyMeasurement, UUID } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import { ConfirmDialog, notify, RETRY_LABEL } from '@/ui/components/common';
import { BODY_TEXTS as T } from './bodyTexts';

export interface BodyMeasurementDelete {
  /** 메뉴 `삭제`: 확인 다이얼로그를 연다 */
  requestDelete: (measurement: BodyMeasurement) => void;
  /** 확인 다이얼로그. 화면에 그려 둔다 */
  dialog: ReactNode;
}

/**
 * 측정 기록 삭제 (T8 5.3절). 삭제가 끝나면 `onDeleted`를 부르고 `실행 취소` 토스트를 띄운다.
 * 이동은 화면이 `onDeleted`에서 한다(S-15는 `/body`로 replace, S-14는 머문다).
 */
export function useBodyMeasurementDelete(onDeleted?: () => void): BodyMeasurementDelete {
  const { bodyMeasurements } = useRepositories();
  const [target, setTarget] = useState<BodyMeasurement | null>(null);

  const undo = async (id: UUID): Promise<void> => {
    try {
      await bodyMeasurements.restore(id);
    } catch (error) {
      console.error(error);
      if (error instanceof DuplicateMeasuredOnError) {
        notify.error(T.restoreConflict);
      } else {
        notify.error(T.undoFailed, { action: { label: RETRY_LABEL, onClick: () => undo(id) } });
      }
    }
  };

  const confirm = async () => {
    if (!target) return;
    await bodyMeasurements.remove(target.id);
    onDeleted?.();
    notify.undoable(T.deleted, () => undo(target.id));
  };

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) setTarget(null);
      }}
      title={T.deleteTitle}
      description={
        target ? T.deleteDescription(target.measuredOn, formatBodyKg(target.weightKg)) : undefined
      }
      confirmLabel="삭제"
      tone="destructive"
      onConfirm={confirm}
    />
  );

  return { requestDelete: setTarget, dialog };
}
