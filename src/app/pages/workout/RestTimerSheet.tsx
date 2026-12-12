import { TimerIcon } from 'lucide-react';
import { formatTimer } from '@/domain/format';
import { BottomSheet } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { usePrefersReducedMotion } from '@/ui/theme/usePrefersReducedMotion';
import type { RestTimerView } from './useRestTimer';
import { REST_TEXTS } from './workoutTexts';

interface RestTimerSheetProps {
  timer: RestTimerView;
  /** 이번 휴식 전체 길이(초). 진행 링 비율에 쓴다. 모르면 `null`(링 없음) */
  totalSec: number | null;
  /** `벤치프레스 3세트`. 남은 세트가 없으면 `null` */
  nextSetLabel: string | null;
  /** 다음 세트로: 시트를 닫고 다음 미완료 세트로 */
  onNextSet: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** S-09 휴식 타이머 (T6 3.2절). 실행 중에는 `-15초`·`건너뛰기`·`+15초`(F-WS-07, 5.2절)를 둔다. */
export function RestTimerSheet({
  timer,
  totalSec,
  nextSetLabel,
  onNextSet,
  onCloseAutoFocus,
}: RestTimerSheetProps) {
  const reducedMotion = usePrefersReducedMotion();
  const remaining = timer.finished ? 0 : (timer.remainingSec ?? 0);

  return (
    <BottomSheet
      open={timer.sheetOpen}
      onOpenChange={(open) => (open ? timer.openSheet() : timer.closeSheet())}
      title={REST_TEXTS.title}
      onCloseAutoFocus={onCloseAutoFocus}
      footer={
        timer.finished ? (
          <Button type="button" size="lg" className="w-full" onClick={onNextSet}>
            {REST_TEXTS.nextSet}
          </Button>
        ) : (
          <div className="grid w-full grid-cols-3 gap-2">
            <Button type="button" variant="outline" size="lg" onClick={() => void timer.adjust(-1)}>
              {REST_TEXTS.minus}
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={() => void timer.skip()}>
              {REST_TEXTS.skip}
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={() => void timer.adjust(1)}>
              {REST_TEXTS.plus}
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col items-center gap-2 py-4">
        <div className="relative flex size-44 items-center justify-center">
          {!reducedMotion && !timer.finished && totalSec !== null && totalSec > 0 && (
            <ProgressRing ratio={remaining / totalSec} />
          )}
          <p aria-live="off" className="text-5xl font-semibold tabular-nums">
            <span className="sr-only">{REST_TEXTS.remaining} </span>
            {formatTimer(remaining)}
          </p>
        </div>
        {/* 종료 안내는 한 번만 읽힌다(T6 3.2절 종료 #1). 영역은 미리 두고 글자만 바꾼다. */}
        <p aria-live="assertive" className="text-lg font-medium">
          {timer.finished ? REST_TEXTS.finished : ''}
        </p>
        {!timer.finished && (
          <p className="text-sm text-muted-foreground">
            {nextSetLabel ? `${REST_TEXTS.next} ${nextSetLabel}` : REST_TEXTS.noNextSet}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}

const RING_RADIUS = 80;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** 남은 비율 진행 링. 움직임 줄이기에서는 그리지 않는다(T6 3.2절 #3) */
function ProgressRing({ ratio }: { ratio: number }) {
  const clamped = Math.min(1, Math.max(0, ratio));
  return (
    <svg aria-hidden="true" viewBox="0 0 176 176" className="absolute inset-0 -rotate-90">
      <circle
        cx="88"
        cy="88"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="8"
        className="stroke-muted"
      />
      <circle
        cx="88"
        cy="88"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={RING_LENGTH * (1 - clamped)}
        className="stroke-primary transition-[stroke-dashoffset] duration-300 ease-linear"
      />
    </svg>
  );
}

/** S-08 헤더 #2 휴식 표시 (T6 3.1절). 시트가 닫혀 있을 때만 보이고, 누르면 시트를 연다 */
export function RestIndicator({ timer }: { timer: RestTimerView }) {
  if (timer.notice) {
    return (
      <p role="status" className="flex items-center gap-1 border-b bg-muted px-4 py-2 text-sm">
        <TimerIcon aria-hidden="true" className="size-4" />
        {REST_TEXTS.headerFinished}
      </p>
    );
  }
  if (timer.remainingSec === null || timer.sheetOpen) return null;
  return (
    <button
      type="button"
      onClick={timer.openSheet}
      className="flex min-h-11 w-full items-center gap-1 border-b bg-muted px-4 text-left text-sm"
    >
      <TimerIcon aria-hidden="true" className="size-4" />
      <span aria-live="off" className="tabular-nums">
        {REST_TEXTS.headerLabel} {formatTimer(timer.remainingSec)}
      </span>
    </button>
  );
}
