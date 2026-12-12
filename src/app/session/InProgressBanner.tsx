import { TimerIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDate, formatTimer } from '@/domain/format';
import type { UUID } from '@/domain/types';
import type { InProgressSessionResult, SessionSummary } from '@/state/useInProgressSession';
import { useRepositories } from '@/state/useRepositories';
import {
  BusyButton,
  ConfirmDialog,
  EmptyState,
  notify,
  RETRY_LABEL,
} from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { SESSION_TEXTS } from './sessionTexts';
import { useSessionClock } from './useSessionClock';
import { useSessionConflict } from './useSessionConflict';

const sessionName = (summary: SessionSummary) => summary.routineName ?? SESSION_TEXTS.emptySession;

/**
 * 홈 블록 ① 진행 중 세션 배너와 세션 취소 (T5 6.3.2절 #1·#2, T6 4.7.1절 #1), 정리 안내(T6 4.7.5절).
 * 세션이 없으면 아무것도 그리지 않고, 조회에 실패하면 그 자리에 오류 상태를 보인다.
 */
export function InProgressBanner({
  result,
  onRetry,
}: {
  result: InProgressSessionResult;
  onRetry: () => void;
}) {
  if (result.status === 'error') {
    return (
      <EmptyState
        variant="error"
        className="py-6"
        action={{ label: RETRY_LABEL, onClick: onRetry }}
      />
    );
  }
  if (result.status !== 'ready') return null;
  return (
    <div className="flex flex-col gap-3">
      <ResumeCard summary={result.current} />
      {result.others.length > 0 && <CleanupNotice others={result.others} />}
    </div>
  );
}

function ResumeCard({ summary }: { summary: SessionSummary }) {
  const navigate = useNavigate();
  const { sessions } = useRepositories();
  const { handleConflict, conflictDialog } = useSessionConflict();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { elapsedSec, restSec } = useSessionClock(summary.session);

  const undo = async (id: UUID): Promise<void> => {
    try {
      await sessions.restore(id);
    } catch (error) {
      // 그사이 다른 세션을 시작했으면 되살리지 않고 충돌 다이얼로그를 연다(IA 5.7절).
      if (handleConflict(error)) return;
      console.error('[session] 세션 취소 되돌리기 실패', error);
      notify.error(SESSION_TEXTS.undoFailed, {
        action: { label: RETRY_LABEL, onClick: () => undo(id) },
      });
    }
  };

  const cancel = async () => {
    const { id } = summary.session;
    await sessions.cancel(id);
    notify.undoable(SESSION_TEXTS.cancelled, () => undo(id));
  };

  return (
    <section
      aria-labelledby="in-progress-title"
      className="flex flex-col gap-2 rounded-lg border bg-card p-4"
    >
      <h2 id="in-progress-title" className="text-sm font-semibold text-muted-foreground">
        {SESSION_TEXTS.bannerTitle}
      </h2>
      <p className="flex items-baseline gap-3">
        <span className="truncate text-base font-semibold">{sessionName(summary)}</span>
        <span aria-live="off" className="text-sm tabular-nums">
          {SESSION_TEXTS.elapsed} {formatTimer(elapsedSec)}
        </span>
      </p>
      <p className="text-sm text-muted-foreground">
        {SESSION_TEXTS.completed(summary.completedSets, summary.totalSets)}
      </p>
      {restSec !== null && (
        <p aria-live="off" className="flex items-center gap-1 text-sm tabular-nums">
          <TimerIcon aria-hidden="true" className="size-4" />
          {SESSION_TEXTS.rest} {formatTimer(restSec)}
        </p>
      )}
      <Button type="button" size="lg" className="w-full" onClick={() => void navigate('/workout')}>
        {SESSION_TEXTS.resume}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="self-start text-destructive"
        onClick={() => setConfirmOpen(true)}
      >
        {SESSION_TEXTS.cancel}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="destructive"
        title={SESSION_TEXTS.cancelTitle}
        description={SESSION_TEXTS.cancelDescription(summary.completedSets)}
        confirmLabel={SESSION_TEXTS.cancelConfirm}
        onConfirm={cancel}
      />
      {conflictDialog}
    </section>
  );
}

/** 진행 중 세션이 2개 이상일 때 나머지를 하나씩 종료한다. 완료 세트가 있으면 기록으로, 없으면 삭제(`finish()`) */
function CleanupNotice({ others }: { others: SessionSummary[] }) {
  const { sessions } = useRepositories();
  const [busyId, setBusyId] = useState<UUID | null>(null);

  const finish = async (id: UUID) => {
    setBusyId(id);
    try {
      await sessions.finish(id);
    } catch (error) {
      console.error('[session] 진행 중 세션 정리 실패', error);
      notify.error(SESSION_TEXTS.cleanupFailed, {
        action: { label: RETRY_LABEL, onClick: () => finish(id) },
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-labelledby="cleanup-title"
      className="flex flex-col gap-2 rounded-lg border bg-warning-soft p-4 text-warning-soft-foreground"
    >
      <h2 id="cleanup-title" className="text-sm font-semibold">
        {SESSION_TEXTS.cleanupTitle(others.length)}
      </h2>
      <p className="text-sm">{SESSION_TEXTS.cleanupDescription}</p>
      <ul className="flex flex-col gap-2">
        {others.map((summary) => {
          const { id, startedAt } = summary.session;
          const label = SESSION_TEXTS.cleanupItem(
            sessionName(summary),
            formatDate(startedAt),
            summary.completedSets,
          );
          const action =
            summary.completedSets > 0 ? SESSION_TEXTS.cleanupFinish : SESSION_TEXTS.cleanupDelete;
          return (
            <li key={id} className="flex items-center justify-between gap-2">
              <span className="text-sm">{label}</span>
              <BusyButton
                type="button"
                size="sm"
                variant="outline"
                busy={busyId === id}
                disabled={busyId !== null}
                aria-label={`${label} ${action}`}
                onClick={() => void finish(id)}
              >
                {action}
              </BusyButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
