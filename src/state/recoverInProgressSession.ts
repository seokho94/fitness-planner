// 진행 중 세션 복구 (T6 4.7.3절, LC 2.2절 4단계). 화면 이동은 하지 않는다(S-08로 자동 이동 없음).
import type { SessionRepository } from '@/data/repositories/sessionRepository';
import type { RestTimerNotifier } from '@/domain/platform/restTimerNotifier';
import { restRemainingSec } from '@/domain/restTimer';
import type { WorkoutSession } from '@/domain/types';
import { useRestTimerStore } from './restTimerStore';

export interface RecoverInProgressDeps {
  sessions: Pick<SessionRepository, 'getInProgress' | 'setRestTimer'>;
  notifier: Pick<RestTimerNotifier, 'cancel'>;
  /** 기본값: `Date.now` */
  now?: () => number;
}

export type RecoveryResult =
  | { status: 'none' }
  | {
      status: 'recovered';
      session: WorkoutSession;
      /** 복구 뒤 휴식 타이머 상태 */
      restTimer: 'running' | 'expired' | 'idle';
      /** 정리가 필요한 나머지 진행 중 세션 수(T6 4.7.5절) */
      othersCount: number;
    };

/**
 * `getInProgress()`로 진행 중 세션을 찾아 휴식 타이머를 정리한다.
 * - 남은 시간이 있으면 그대로 둔다. 화면이 종료 예정 시각으로 다시 계산하고 S-09 시트는 열지 않는다.
 * - 이미 지났으면 소리 없이 `restTimerEndsAt=null`을 저장한다. 저장에 실패하면 화면만 대기로 보이고 다음 복구 때 다시 정리한다.
 * 조회 실패는 그대로 던진다(부트가 `SESSION_LOOKUP_FAILED`로 기록하고 홈이 오류 상태를 보인다).
 */
export async function recoverInProgressSession(
  deps: RecoverInProgressDeps,
): Promise<RecoveryResult> {
  const found = await deps.sessions.getInProgress();
  if (!found) return { status: 'none' };
  const { session, others } = found;

  if (others.length > 0) {
    console.error(
      `[session] 진행 중 세션이 ${others.length + 1}개입니다. 가장 늦게 시작한 세션을 복구합니다`,
      others.map((other) => other.id),
    );
  }

  // Android 예약 알림 정리. 웹은 아무 일도 없다(T6 AN-3).
  await deps.notifier.cancel().catch((error: unknown) => {
    console.error('[session] 휴식 알림 취소 실패', error);
  });

  const endsAt = session.restTimerEndsAt;
  const result = { status: 'recovered', session, othersCount: others.length } as const;
  if (endsAt === null) return { ...result, restTimer: 'idle' };
  const now = (deps.now ?? Date.now)();
  if (restRemainingSec(endsAt, now) > 0) return { ...result, restTimer: 'running' };

  try {
    const cleared = await deps.sessions.setRestTimer(session.id, null);
    return { ...result, session: cleared, restTimer: 'expired' };
  } catch (error) {
    console.error('[session] 지난 휴식 타이머 정리 실패', error);
    useRestTimerStore.getState().markHandled(endsAt);
    return { ...result, restTimer: 'expired' };
  }
}
