import { ChevronRightIcon, TimerIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatTimer } from '@/domain/format';
import { useInProgressSession, type SessionSummary } from '@/state/useInProgressSession';
import { SESSION_TEXTS } from './sessionTexts';
import { useSessionClock } from './useSessionClock';

/**
 * 진행 중 세션 바 (IA 1.4절). 탭 바가 보이는 화면에서 탭 바 바로 위에 붙고, 누르면 S-08로 간다.
 * 홈(S-01)은 화면 안 배너로 대신하므로 `visible=false`로 부른다.
 */
export function ActiveSessionBar({ visible }: { visible: boolean }) {
  const { result } = useInProgressSession();
  if (!visible || result.status !== 'ready') return null;
  return <Bar summary={result.current} />;
}

function Bar({ summary }: { summary: SessionSummary }) {
  const navigate = useNavigate();
  const { elapsedSec, restSec } = useSessionClock(summary.session);
  const name = summary.routineName ?? SESSION_TEXTS.emptySession;
  return (
    <>
      {/* 바에 가려지지 않게 내용 아래에 같은 높이를 둔다 */}
      <div aria-hidden="true" className="h-12" />
      <button
        type="button"
        onClick={() => void navigate('/workout')}
        className="fixed inset-x-0 bottom-[calc(3.5rem+var(--fp-safe-bottom))] z-30 flex h-12 items-center gap-3 border-t bg-primary px-4 pr-[calc(1rem+var(--fp-safe-right))] pl-[calc(1rem+var(--fp-safe-left))] text-left text-sm text-primary-foreground"
      >
        {/* 접근성 이름이 보이는 글자(이름·경과·휴식)를 모두 담도록 앞뒤 안내만 화면 밖에 둔다(WCAG 2.5.3) */}
        <span className="sr-only">{SESSION_TEXTS.bannerTitle} </span>
        <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
        <span aria-live="off" className="tabular-nums">
          {SESSION_TEXTS.elapsed} {formatTimer(elapsedSec)}
        </span>
        {restSec !== null && (
          <span aria-live="off" className="flex items-center gap-1 tabular-nums">
            <TimerIcon aria-hidden="true" className="size-4" />
            {SESSION_TEXTS.rest} {formatTimer(restSec)}
          </span>
        )}
        <span className="sr-only">, {SESSION_TEXTS.resume}</span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
      </button>
    </>
  );
}
