import { useId } from 'react';
import { useInProgressSession } from '@/state/useInProgressSession';
import { BusyButton } from '@/ui/components/common';
import { PageHeader } from '../../layout/PageHeader';
import { useOwnScreen } from '../../navigation/screenHandle';
import { InProgressBanner } from '../../session/InProgressBanner';
import { SESSION_TEXTS } from '../../session/sessionTexts';
import { useStartSession } from '../../session/useSessionConflict';

/**
 * S-01 홈 `/` (T5 6장). 지금은 블록 ① 진행 중 세션 배너(T6 4.7.1절)와 `빈 세션으로 시작`만 있다.
 * 오늘 루틴·이번 주·최근 체중 블록은 홈 화면 작업(S10)에서 더한다.
 */
export function HomePage() {
  const title = useOwnScreen()?.handle.title ?? '';
  const { result, retry } = useInProgressSession();
  const { start, busy, conflictDialog } = useStartSession();
  const reasonId = useId();
  const blocked = result.status === 'ready';

  return (
    <>
      <PageHeader title={title} />
      <section data-screen="S-01" className="flex flex-col gap-4 px-4 py-4">
        <InProgressBanner result={result} onRetry={retry} />
        {/* 판정 전에는 시작 버튼을 그리지 않고, 조회 실패 중에는 막는다(T5 6.6절, T6 4.7.5절) */}
        {result.status !== 'loading' && (
          <div className="flex flex-col gap-2">
            <BusyButton
              type="button"
              variant="outline"
              busy={busy}
              disabled={result.status !== 'none'}
              aria-describedby={blocked ? reasonId : undefined}
              onClick={() => void start(null)}
            >
              {SESSION_TEXTS.startEmpty}
            </BusyButton>
            {blocked && (
              <p id={reasonId} className="text-sm text-muted-foreground">
                {SESSION_TEXTS.startBlocked}
              </p>
            )}
          </div>
        )}
      </section>
      {conflictDialog}
    </>
  );
}
