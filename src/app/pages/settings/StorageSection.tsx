import { ChevronRightIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PersistenceStatus, StorageEstimate, StoragePersistencePort } from '@/platform/types';
import { usePlatform } from '@/platform/usePlatform';
import { BottomSheet, BusyButton, notify } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import {
  formatBytes,
  PERSISTENCE_BODIES,
  PERSISTENCE_LABELS,
  SETTINGS_TEXTS as T,
} from './settingsTexts';
import { useBackupExport } from './useBackupExport';

/** 보존 상태와 사용량. 실패하면 `확인할 수 없음`, 사용량 줄 숨김 */
function readStorage(
  storage: StoragePersistencePort,
): Promise<[PersistenceStatus, StorageEstimate | null]> {
  return Promise.all([
    storage.status().catch((): PersistenceStatus => 'unsupported'),
    storage.estimate().catch(() => null),
  ]);
}

/**
 * 저장소 (T9 5.1절 #10·#11, 5.4절). 보존 상태와 사용량은 storage 포트로 읽는다.
 * 상태 줄을 누르면 안내 시트를 열고, `보존 안 됨`이면 `보존 요청`을 둔다.
 */
export function StorageSection({ onExported }: { onExported: () => void }) {
  const { storage } = usePlatform();
  const [status, setStatus] = useState<PersistenceStatus | null>(null);
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);
  const [open, setOpen] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const exporter = useBackupExport(onExported);

  useEffect(() => {
    let active = true;
    void readStorage(storage).then(([nextStatus, nextEstimate]) => {
      if (!active) return;
      setStatus(nextStatus);
      setEstimate(nextEstimate);
    });
    return () => {
      active = false;
    };
  }, [storage]);

  const requestPersist = async () => {
    setRequesting(true);
    const granted = await storage.requestPersist().catch(() => false);
    setRequesting(false);
    if (granted) notify.success(T.persistGranted);
    else notify.error(T.persistDenied);
    const [nextStatus, nextEstimate] = await readStorage(storage);
    setStatus(nextStatus);
    setEstimate(nextEstimate);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={status === null}
        className="flex min-h-11 items-center justify-between gap-2 text-left text-sm"
      >
        <span>{T.persistence}</span>
        <span className="flex items-center gap-1 text-muted-foreground">
          {status && PERSISTENCE_LABELS[status]}
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </span>
      </button>
      {estimate && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span>{T.usage}</span>
          <span className="text-muted-foreground">
            {formatBytes(estimate.usageBytes)} / 약 {formatBytes(estimate.quotaBytes)}
          </span>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{T.uninstallNote}</p>

      <BottomSheet
        open={open && status !== null}
        onOpenChange={setOpen}
        title={T.storageSheetTitle}
        footer={
          <>
            {status === 'not-persisted' && (
              <BusyButton
                type="button"
                variant="secondary"
                busy={requesting}
                onClick={() => void requestPersist()}
              >
                {T.requestPersist}
              </BusyButton>
            )}
            <BusyButton type="button" busy={exporter.busy} onClick={() => void exporter.run()}>
              {T.exportJson}
            </BusyButton>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {T.close}
            </Button>
          </>
        }
      >
        {status && <p className="pb-2 text-sm">{PERSISTENCE_BODIES[status]}</p>}
      </BottomSheet>
    </>
  );
}
