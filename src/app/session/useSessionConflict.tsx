import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { SessionAlreadyInProgressError } from '@/domain/errors';
import { formatDuration } from '@/domain/format';
import type { UUID } from '@/domain/types';
import { readInProgressSummary, type SessionSummary } from '@/state/useInProgressSession';
import { useRepositories } from '@/state/useRepositories';
import { ConfirmDialog, notify, RETRY_LABEL } from '@/ui/components/common';
import { SESSION_TEXTS } from './sessionTexts';

/** 충돌 다이얼로그 설명: 루틴 이름과 `N시간 M분 경과` (IA 5.7절) */
function describe({ session, routineName }: SessionSummary, now: number): string {
  const duration = formatDuration((now - Date.parse(session.startedAt)) / 1000);
  return SESSION_TEXTS.conflictDescription(routineName ?? SESSION_TEXTS.emptySession, duration);
}

export interface SessionConflict {
  /** `SessionAlreadyInProgressError`면 다이얼로그를 열고 true. 다른 오류는 false(호출한 쪽이 처리) */
  handleConflict: (error: unknown) => boolean;
  /** 화면에 그릴 다이얼로그 */
  conflictDialog: ReactNode;
}

/**
 * `SessionAlreadyInProgressError` 공통 처리 (IA 5.7절). `start()`·`restore()`를 부르는 모든 진입점이 쓴다.
 * 새 세션을 만들거나 기존 세션을 건드리지 않고, `이어하기`는 `/workout`, `닫기`는 다이얼로그만 닫는다.
 */
export function useSessionConflict(): SessionConflict {
  const { sessions, routines } = useRepositories();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<{ open: boolean; description: string }>({
    open: false,
    description: SESSION_TEXTS.conflictFallback,
  });
  const request = useRef(0);

  const handleConflict = useCallback(
    (error: unknown) => {
      if (!(error instanceof SessionAlreadyInProgressError)) return false;
      // 세션 정보를 읽은 뒤 연다. 못 읽으면 일반 문구로 연다.
      const id = ++request.current;
      readInProgressSummary({ sessions, routines })
        .then((summary) =>
          summary ? describe(summary.current, Date.now()) : SESSION_TEXTS.conflictFallback,
        )
        .catch((readError: unknown) => {
          console.error('[session] 충돌 다이얼로그 세션 조회 실패', readError);
          return SESSION_TEXTS.conflictFallback;
        })
        .then((description) => {
          if (id === request.current) setDialog({ open: true, description });
        });
      return true;
    },
    [sessions, routines],
  );

  const conflictDialog = (
    <ConfirmDialog
      open={dialog.open}
      onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
      title={SESSION_TEXTS.conflictTitle}
      description={dialog.description}
      cancelLabel={SESSION_TEXTS.close}
      confirmLabel={SESSION_TEXTS.resume}
      onConfirm={() => navigate('/workout')}
    />
  );

  return { handleConflict, conflictDialog };
}

/**
 * 세션 시작 (T5 6.4절). 성공하면 `/workout`, 진행 중 세션이 있으면 충돌 다이얼로그,
 * 그 밖의 실패는 오류 토스트 + `다시 시도`. 처리 중에는 한 번만 실행한다.
 */
export function useStartSession() {
  const { sessions } = useRepositories();
  const navigate = useNavigate();
  const { handleConflict, conflictDialog } = useSessionConflict();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const start = useCallback(
    (routineId: UUID | null): Promise<void> => {
      const run = async (): Promise<void> => {
        if (running.current) return;
        running.current = true;
        setBusy(true);
        try {
          await sessions.start({ routineId });
          await navigate('/workout');
        } catch (error) {
          // 다이얼로그·토스트를 띄우기 전에 버튼을 다시 활성으로 둔다(IA 5.7절).
          if (!handleConflict(error)) {
            console.error('[session] 세션 시작 실패', error);
            notify.error(SESSION_TEXTS.startFailed, {
              action: { label: RETRY_LABEL, onClick: run },
            });
          }
        } finally {
          running.current = false;
          setBusy(false);
        }
      };
      return run();
    },
    [sessions, navigate, handleConflict],
  );

  return { start, busy, conflictDialog };
}
