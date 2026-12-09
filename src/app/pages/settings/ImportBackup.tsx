import { CheckIcon, CircleAlertIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DeviceDataSummary } from '@/data/deviceDataSummary';
import {
  hiddenIssuesText,
  ImportError,
  importErrorCopyText,
  importErrorView,
  isImportError,
  type ImportErrorAction,
  type ImportErrorCode,
} from '@/domain/backup/importErrors';
import type { ValidatedBackup } from '@/domain/backup/importValidation';
import { formatDate, formatTime } from '@/domain/format';
import { usePlatform } from '@/platform/usePlatform';
import { useDataManagement } from '@/state/useDataManagement';
import { BottomSheet, BusyButton, ConfirmDialog, notify } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { finishImport } from '../../backup/backupImport';
import { IMPORT_ACTION_LABELS, SETTINGS_TEXTS as T, truncateFileName } from './settingsTexts';
import { useBackupExport } from './useBackupExport';

type Step =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'preview'; backup: ValidatedBackup; fileName: string }
  | { kind: 'confirm'; backup: ValidatedBackup; fileName: string; summary: DeviceDataSummary }
  | { kind: 'error'; error: ImportError; backup: ValidatedBackup | null; busy: boolean };

const count = (n: number) => n.toLocaleString('ko-KR');

/** ImportError가 아닌 예외도 오류 시트로 보인다. 기술 정보는 콘솔에만 남긴다(IA 5.5절) */
function toImportError(error: unknown, fallback: ImportErrorCode): ImportError {
  if (isImportError(error)) return error;
  console.error('[import] 예상하지 못한 오류', error);
  return new ImportError(fallback, { cause: error });
}

/**
 * `백업 파일 가져오기` (T9 3장, 5.1절 #9). 파일 선택 → 검증(시트 busy) → 미리보기(3.10절 A)
 * → 덮어쓰기 확인(3.9절, B) → 쓰기 → 홈으로 replace. 실패는 오류 시트(3.8절, C~E).
 * 병합(F-IO-05)이 아직 없으므로 방식 선택 영역을 숨기고 덮어쓰기로 동작한다(T9 0장).
 */
export function ImportBackup({ onExported }: { onExported: () => void }) {
  const platform = usePlatform();
  const navigate = useNavigate();
  const data = useDataManagement();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [exportedFirst, setExportedFirst] = useState(false);
  const exporter = useBackupExport(onExported);

  const close = () => setStep({ kind: 'idle' });

  const start = async () => {
    let file: File | null;
    try {
      file = await platform.files.pickImportFile();
    } catch (error) {
      setStep({
        kind: 'error',
        error: toImportError(error, 'NOT_JSON'),
        backup: null,
        busy: false,
      });
      return;
    }
    if (!file) return;
    setStep({ kind: 'checking' });
    try {
      const backup = await data.prepareImport(file);
      setStep({ kind: 'preview', backup, fileName: file.name });
    } catch (error) {
      setStep({
        kind: 'error',
        error: toImportError(error, 'NOT_JSON'),
        backup: null,
        busy: false,
      });
    }
  };

  const openConfirm = async (backup: ValidatedBackup, fileName: string) => {
    let summary: DeviceDataSummary;
    try {
      summary = await data.readDeviceSummary();
    } catch (error) {
      console.error('[import] 기기 데이터 건수 확인 실패', error);
      summary = { completedSessions: 0, bodyMeasurements: 0, hasInProgressSession: false };
    }
    setExportedFirst(false);
    setStep({ kind: 'confirm', backup, fileName, summary });
  };

  /** 쓰기. 성공하면 홈으로, 실패하면 오류 시트 */
  const apply = async (backup: ValidatedBackup) => {
    try {
      await data.applyImport(backup);
    } catch (error) {
      setStep({ kind: 'error', error: toImportError(error, 'WRITE_FAILED'), backup, busy: false });
      return;
    }
    finishImport(navigate);
  };

  const runAction = async (action: ImportErrorAction) => {
    if (step.kind !== 'error') return;
    switch (action) {
      case 'close':
        close();
        return;
      case 'pickAnother':
        close();
        await start();
        return;
      case 'copy':
        try {
          await navigator.clipboard.writeText(importErrorCopyText(step.error));
          notify.success(T.copied);
        } catch (error) {
          console.error('[import] 오류 내용 복사 실패', error);
          notify.error(T.copyFailed);
        }
        return;
      case 'goToSession':
        close();
        void navigate('/workout');
        return;
      case 'retry':
        if (!step.backup) return;
        setStep({ ...step, busy: true });
        await apply(step.backup);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={step.kind !== 'idle'}
        onClick={() => void start()}
      >
        {T.importBackup}
      </Button>

      <BottomSheet
        open={step.kind === 'checking'}
        onOpenChange={() => undefined}
        title={T.importSheetTitle}
        busy
      >
        <p className="pb-4 text-sm text-muted-foreground" role="status">
          {T.checkingFile}
        </p>
      </BottomSheet>

      <BottomSheet
        open={step.kind === 'preview'}
        onOpenChange={(open) => !open && close()}
        title={T.importSheetTitle}
        footer={
          step.kind === 'preview' && (
            <>
              <Button type="button" variant="outline" onClick={close}>
                {T.cancel}
              </Button>
              <Button type="button" onClick={() => void openConfirm(step.backup, step.fileName)}>
                {T.importStart}
              </Button>
            </>
          )
        }
      >
        {step.kind === 'preview' && <ImportPreview backup={step.backup} fileName={step.fileName} />}
      </BottomSheet>

      <ConfirmDialog
        open={step.kind === 'confirm'}
        onOpenChange={(open) => {
          if (open) return;
          // 취소하면 미리보기로 돌아간다. 쓰기가 실패해 이미 오류 시트로 바뀌었으면 그대로 둔다
          setStep((prev) =>
            prev.kind === 'confirm'
              ? { kind: 'preview', backup: prev.backup, fileName: prev.fileName }
              : prev,
          );
        }}
        title={T.overwriteTitle}
        description={step.kind === 'confirm' ? overwriteDescription(step.summary) : undefined}
        confirmLabel={T.overwriteConfirm}
        tone="destructive"
        onConfirm={() => (step.kind === 'confirm' ? apply(step.backup) : undefined)}
      >
        <div className="flex items-center gap-2">
          <BusyButton
            type="button"
            variant="outline"
            busy={exporter.busy}
            onClick={async () => {
              if (await exporter.run()) setExportedFirst(true);
            }}
          >
            {T.exportFirst}
          </BusyButton>
          {exportedFirst && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <CheckIcon aria-hidden="true" className="size-4" />
              {T.exportedMark}
            </span>
          )}
        </div>
      </ConfirmDialog>

      <ImportErrorSheet
        error={step.kind === 'error' ? step.error : null}
        busy={step.kind === 'error' && step.busy}
        onClose={close}
        onAction={(action) => void runAction(action)}
      />
    </>
  );
}

function overwriteDescription(summary: DeviceDataSummary): string {
  const base = `지금 기기의 운동 기록 ${count(summary.completedSessions)}회와 체성분 ${count(summary.bodyMeasurements)}건이 파일 내용으로 바뀝니다. 되돌릴 수 없어요.`;
  return summary.hasInProgressSession ? `${base} ${T.overwriteInProgress}` : base;
}

function ImportPreview({ backup, fileName }: { backup: ValidatedBackup; fileName: string }) {
  const { preview } = backup;
  return (
    <div className="flex flex-col gap-3 pb-2 text-sm">
      <p className="break-all text-muted-foreground" title={fileName}>
        {truncateFileName(fileName)}
      </p>
      <dl className="flex flex-col gap-1">
        <div className="flex gap-2">
          <dt className="text-muted-foreground">{T.exportedOn}</dt>
          <dd>
            {formatDate(backup.exportedAt)} {formatTime(backup.exportedAt)}
          </dd>
        </div>
      </dl>
      <p>
        운동 기록 {count(preview.completedSessions)}회, 세트 {count(preview.completedSets)}개
        <br />
        루틴 {count(preview.routines)}개, 체성분 {count(preview.bodyMeasurements)}건
      </p>
      <p className="text-muted-foreground">{T.importModeOverwrite}</p>
    </div>
  );
}

function ImportErrorSheet({
  error,
  busy,
  onClose,
  onAction,
}: {
  error: ImportError | null;
  busy: boolean;
  onClose: () => void;
  onAction: (action: ImportErrorAction) => void;
}) {
  const view = error && importErrorView(error);
  return (
    <BottomSheet
      open={view !== null}
      onOpenChange={(open) => !open && onClose()}
      title={view?.title ?? ''}
      busy={busy}
      footer={view?.actions.map((action) => (
        <BusyButton
          key={action}
          type="button"
          variant={action === 'close' ? 'default' : 'outline'}
          busy={busy && action === 'retry'}
          onClick={() => onAction(action)}
        >
          {IMPORT_ACTION_LABELS[action]}
        </BusyButton>
      ))}
    >
      {view && (
        <div className="flex flex-col gap-3 pb-2 text-sm">
          <p role="alert" className="flex items-start gap-2 text-destructive">
            <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{view.message}</span>
          </p>
          <p className="text-muted-foreground">{view.unchangedText}</p>
          {view.groups.map((group) => (
            <section key={group.table} className="flex flex-col gap-1">
              <h3 className="font-medium">{group.title}</h3>
              <ul className="flex flex-col gap-0.5">
                {group.lines.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
          {view.hiddenCount > 0 && (
            <p className="text-muted-foreground">{hiddenIssuesText(view.hiddenCount)}</p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
