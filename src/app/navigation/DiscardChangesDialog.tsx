import { useId } from 'react';
import { useOverlay } from './overlayStack';
import type { UnsavedChangesBlocker } from './useUnsavedChangesBlocker';

/**
 * useUnsavedChangesBlocker와 짝을 이루는 확인 다이얼로그 (IA 2.4절, 3.3절).
 * 공통 ConfirmDialog(AlertDialog)가 생기면 그것으로 바꾼다.
 */
export function DiscardChangesDialog({ blocker }: { blocker: UnsavedChangesBlocker }) {
  const titleId = useId();
  useOverlay(blocker.open, blocker.keepEditing);

  if (!blocker.open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-sm rounded-lg bg-background p-6 shadow-lg"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          변경 사항을 버릴까요?
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">저장하지 않은 내용은 사라져요.</p>
        <div className="mt-6 flex justify-end gap-2">
          {/* destructive 확인이라 처음 포커스는 취소 (IA 3.3절) */}
          <button
            type="button"
            autoFocus
            className="touch-target rounded-md border px-4"
            onClick={blocker.keepEditing}
          >
            취소
          </button>
          <button
            type="button"
            className="touch-target rounded-md bg-destructive px-4 text-destructive-foreground"
            onClick={blocker.discard}
          >
            버리기
          </button>
        </div>
      </div>
    </div>
  );
}
