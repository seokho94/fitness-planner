// 장애 화면 A~E (LC 4장). 라우터 바깥에서 그리는 전체 화면이며 URL을 바꾸지 않는다.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import type { PlatformKind } from '@/platform/types';
import { BusyButton } from '@/ui/components/common/Loading';
import { notify } from '@/ui/components/common/notify';
import { Button } from '@/ui/components/ui/button';
import type { FatalReason } from '../bootstrap';
import {
  BLOCKED_TEXT,
  BOOT_ACTIONS,
  EXPORT_FAILED_MESSAGE,
  FATAL_TEXTS,
  IDB_UNAVAILABLE_ANDROID_BODY,
  OUTDATED_TEXT,
  STORAGE_WARNING_TEXT,
} from './bootTexts';

/** 백업 내보내기. 연결 전(T19 비상 내보내기, T9 일반 내보내기)에는 넘기지 않아 버튼이 비활성이다 */
export type ExportHandler = () => Promise<void>;

interface FaultLayoutProps {
  title: string;
  body: string;
  children: ReactNode;
}

/** 제목에 포커스를 두고 role="alert"로 알린다 (LC 4.1절, IA 5.6절) */
function FaultLayout({ title, body, children }: FaultLayoutProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, [title]);

  return (
    <main
      role="alert"
      className="flex min-h-svh flex-col justify-center gap-4 bg-background px-6 pt-(--fp-safe-top) pb-(--fp-safe-bottom) text-foreground"
    >
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="flex items-center gap-2 text-xl font-semibold outline-none"
      >
        <TriangleAlert aria-hidden="true" className="size-6 shrink-0 text-destructive" />
        {title}
      </h1>
      <p className="text-sm text-muted-foreground">{body}</p>
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </main>
  );
}

function PrimaryButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button size="lg" className="w-full" onClick={onClick}>
      {label}
    </Button>
  );
}

function SecondaryButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="outline" className="w-full" onClick={onClick}>
      {label}
    </Button>
  );
}

/** 실패하면 토스트를 띄우고 비활성으로 바꾼다 (LC 4.3절 #3) */
function ExportButton({ onExport, primary }: { onExport?: ExportHandler; primary: boolean }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleClick = async () => {
    if (!onExport) return;
    setBusy(true);
    try {
      await onExport();
    } catch (error) {
      console.error('[boot] 백업 내보내기 실패', error);
      notify.error(EXPORT_FAILED_MESSAGE);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BusyButton
      variant={primary ? 'default' : 'outline'}
      size={primary ? 'lg' : 'default'}
      className="w-full"
      busy={busy}
      disabled={!onExport || failed}
      onClick={() => void handleClick()}
    >
      {BOOT_ACTIONS.export}
    </BusyButton>
  );
}

export interface FatalScreenProps {
  reason: FatalReason;
  platformKind: PlatformKind;
  /** 1단계부터 다시 */
  onRetry: () => void;
  /** 다시 불러오기(웹 location.reload) */
  onReload: () => void;
  /** 비상 내보내기 (LC 4.3절). T19에서 연결한다 */
  onEmergencyExport?: ExportHandler;
}

/** 화면 A·B·C와 변형 */
export function FatalScreen({
  reason,
  platformKind,
  onRetry,
  onReload,
  onEmergencyExport,
}: FatalScreenProps) {
  const text = FATAL_TEXTS[reason];

  switch (reason) {
    case 'IDB_UNAVAILABLE':
      return (
        <FaultLayout
          title={text.title}
          body={platformKind === 'android' ? IDB_UNAVAILABLE_ANDROID_BODY : text.body}
        >
          <PrimaryButton label={BOOT_ACTIONS.retry} onClick={onRetry} />
        </FaultLayout>
      );
    case 'OPEN_FAILED':
      return (
        <FaultLayout title={text.title} body={text.body}>
          <PrimaryButton label={BOOT_ACTIONS.retry} onClick={onRetry} />
          <ExportButton onExport={onEmergencyExport} primary={false} />
        </FaultLayout>
      );
    case 'DB_TOO_NEW':
      return (
        <FaultLayout title={text.title} body={text.body}>
          <PrimaryButton label={BOOT_ACTIONS.reload} onClick={onReload} />
        </FaultLayout>
      );
    case 'OPEN_TIMEOUT':
      return (
        <FaultLayout title={text.title} body={text.body}>
          <PrimaryButton
            label={BOOT_ACTIONS.retry}
            onClick={platformKind === 'android' ? onRetry : onReload}
          />
        </FaultLayout>
      );
    case 'UPGRADE_FAILED':
    case 'UPGRADE_QUOTA':
      return (
        <FaultLayout title={text.title} body={text.body}>
          <ExportButton onExport={onEmergencyExport} primary />
          <SecondaryButton label={BOOT_ACTIONS.retry} onClick={onReload} />
        </FaultLayout>
      );
  }
}

/** 화면 D: 다른 탭이 이전 버전으로 열려 있음. 다른 탭이 닫히면 BootGate가 자동으로 진행한다 */
export function BlockedScreen({ onReload }: { onReload: () => void }) {
  return (
    <FaultLayout title={BLOCKED_TEXT.title} body={BLOCKED_TEXT.body}>
      <PrimaryButton label={BOOT_ACTIONS.retry} onClick={onReload} />
    </FaultLayout>
  );
}

/** 화면 D': 이 탭이 이전 버전임 */
export function OutdatedScreen({ onReload }: { onReload: () => void }) {
  return (
    <FaultLayout title={OUTDATED_TEXT.title} body={OUTDATED_TEXT.body}>
      <PrimaryButton label={BOOT_ACTIONS.reload} onClick={onReload} />
    </FaultLayout>
  );
}

export interface StorageWarningScreenProps {
  onContinue: () => void;
  /** 일반 내보내기 (T9 2장). 이 화면에 머문다 */
  onExport?: ExportHandler;
}

/** 화면 E: 저장 공간 부족 (비차단) */
export function StorageWarningScreen({ onContinue, onExport }: StorageWarningScreenProps) {
  return (
    <FaultLayout title={STORAGE_WARNING_TEXT.title} body={STORAGE_WARNING_TEXT.body}>
      <ExportButton onExport={onExport} primary />
      <SecondaryButton label={BOOT_ACTIONS.continue} onClick={onContinue} />
    </FaultLayout>
  );
}
