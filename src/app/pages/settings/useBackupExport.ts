import { useCallback, useRef, useState } from 'react';
import { useDataManagement } from '@/state/useDataManagement';
import { notify, RETRY_LABEL } from '@/ui/components/common';
import { notifyExportOutcome } from '../../backup/backupExport';
import { SETTINGS_TEXTS as T } from './settingsTexts';

/**
 * JSON 내보내기 (T9 2.1절). 처리 중에는 다시 실행하지 않는다.
 * 저장(`saved`·`shared`)하면 true. 취소·실패면 false이고, 실패는 `[다시 시도]` 토스트로 알린다.
 */
export function useBackupExport(onExported?: () => void) {
  const { exportBackup } = useDataManagement();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = useCallback((): Promise<boolean> => {
    async function attempt(): Promise<boolean> {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        const outcome = await exportBackup();
        notifyExportOutcome(outcome);
        const saved = outcome.result !== 'cancelled';
        if (saved) onExported?.();
        return saved;
      } catch (error) {
        console.error('[export] 내보내기 실패', error);
        notify.error(T.exportFailed, {
          action: { label: RETRY_LABEL, onClick: () => void attempt() },
        });
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    }
    return attempt();
  }, [exportBackup, onExported]);

  return { busy, run };
}
