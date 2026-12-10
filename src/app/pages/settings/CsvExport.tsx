import { useRef, useState } from 'react';
import type { CsvTarget } from '@/domain/backup/csv';
import { useDataManagement } from '@/state/useDataManagement';
import { BottomSheet, BusyButton, notify, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/ui/components/ui/toggle-group';
import { CSV_TARGET_OPTIONS, SETTINGS_TEXTS as T } from './settingsTexts';

/**
 * CSV로 내보내기 (T9 5.1절 #8, 6.1절). 시트에서 `운동 기록` / `체성분` 중 하나를 골라 파일 하나를 만든다.
 * 마지막 백업 시각은 바꾸지 않는다(5.2절).
 */
export function CsvExport() {
  const { exportCsv } = useDataManagement();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<CsvTarget>('sets');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function run(selected: CsvTarget): Promise<void> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const { result } = await exportCsv(selected);
      setOpen(false);
      if (result === 'cancelled') notify.info(T.csvCancelled);
      else notify.success(T.csvSaved);
    } catch (error) {
      console.error('[export] CSV 내보내기 실패', error);
      notify.error(T.exportFailed, {
        action: { label: RETRY_LABEL, onClick: () => void run(selected) },
      });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => {
          setTarget('sets');
          setOpen(true);
        }}
      >
        {T.exportCsv}
      </Button>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title={T.csvSheetTitle}
        busy={busy}
        footer={
          <>
            <BusyButton type="button" busy={busy} onClick={() => void run(target)}>
              {T.csvExport}
            </BusyButton>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {T.cancel}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 pb-2">
          <ToggleGroup
            type="single"
            aria-label={T.csvTarget}
            value={target}
            onValueChange={(next) => {
              const option = CSV_TARGET_OPTIONS.find((o) => o.value === next);
              if (option) setTarget(option.value);
            }}
            className="grid grid-cols-2 rounded-lg bg-muted p-1"
          >
            {CSV_TARGET_OPTIONS.map((option) => (
              <ToggleGroupItem
                key={option.value}
                value={option.value}
                className="h-9 rounded-md text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm"
              >
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-xs text-muted-foreground">{T.csvNote}</p>
        </div>
      </BottomSheet>
    </>
  );
}
