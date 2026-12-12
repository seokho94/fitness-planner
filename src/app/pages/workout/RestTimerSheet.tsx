import { TimerIcon } from 'lucide-react';
import { formatTimer } from '@/domain/format';
import { BottomSheet, ProgressRing } from '@/ui/components/common';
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
          <div className="grid w-full grid-cols-[1fr_1.6fr_1fr] gap-2">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => void timer.adjust(-1)}
            >
              {REST_TEXTS.minus}
            </Button>
            <Button type="button" size="lg" onClick={() => void timer.skip()}>
              {REST_TEXTS.skip}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => void timer.adjust(1)}
            >
              {REST_TEXTS.plus}
            </Button>
          </div>
        )
      }
    >
      <div className="flex flex-col items-center gap-1 py-2">
        <div className="relative flex size-40 items-center justify-center">
          {!reducedMotion && !timer.finished && totalSec !== null && totalSec > 0 && (
            <ProgressRing
              ratio={remaining / totalSec}
              size={160}
              strokeWidth={10}
              className="absolute inset-0"
            />
          )}
          <p aria-live="off" className="text-num-display tabular-nums">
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
