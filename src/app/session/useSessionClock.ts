import { REST_TICK_MS, restRemainingSec } from '@/domain/restTimer';
import type { WorkoutSession } from '@/domain/types';
import { useRestTimerStore } from '@/state/restTimerStore';
import { useNow } from '@/ui/hooks/useNow';

export interface SessionClock {
  /** `now − startedAt`. 앱이 꺼져 있던 시간도 들어간다(T6 4.7.3절) */
  elapsedSec: number;
  /** 휴식 남은 초. 타이머가 없거나 끝났으면 `null` */
  restSec: number | null;
}

/**
 * 홈 배너·진행 중 세션 바의 경과 시간과 휴식 남은 시간. 둘 다 저장된 시각으로 매번 다시 계산한다.
 * 휴식이 돌고 있으면 S-08과 같은 250ms, 아니면 1초마다 갱신한다.
 */
export function useSessionClock(session: WorkoutSession): SessionClock {
  const handledEndsAt = useRestTimerStore((state) => state.handledEndsAt);
  const endsAt =
    session.restTimerEndsAt !== null && session.restTimerEndsAt !== handledEndsAt
      ? session.restTimerEndsAt
      : null;
  const now = useNow(endsAt === null ? 1000 : REST_TICK_MS);
  const remaining = endsAt === null ? 0 : restRemainingSec(endsAt, now);
  return {
    elapsedSec: (now - Date.parse(session.startedAt)) / 1000,
    restSec: remaining > 0 ? remaining : null,
  };
}
