import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { createRestTimerNotifier } from '@/domain/platform/restTimerNotifier';
import {
  REST_ADJUST_SEC,
  REST_FINISHED_AUTO_CLOSE_MS,
  REST_MAX_DISPLAY_SEC,
  REST_NOTICE_MS,
  REST_TICK_MS,
  restRemainingSec,
} from '@/domain/restTimer';
import type { IsoDateTime, UUID } from '@/domain/types';
import { usePlatform } from '@/platform';
import { useRestTimerStore } from '@/state/restTimerStore';
import { useRepositories } from '@/state/useRepositories';
import { useForegroundTask } from '../../lifecycle/useForegroundTask';
import { REST_TEXTS } from './workoutTexts';

// 남은 시간 계산용 현재 시각. 구독자가 있는 동안만 250ms마다 다시 그리게 한다.
// 1초씩 빼는 카운트다운이 아니라 매번 Date.now()로 다시 구하므로 타이머가 늦어져도 표시가 맞다(T6 4.4.3절).
let nowMs = Date.now();
const listeners = new Set<() => void>();
let ticker: ReturnType<typeof setInterval> | null = null;

function subscribeNow(listener: () => void) {
  listeners.add(listener);
  ticker ??= setInterval(() => {
    for (const cb of [...listeners]) cb();
  }, REST_TICK_MS);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && ticker !== null) {
      clearInterval(ticker);
      ticker = null;
    }
  };
}

function getNow() {
  // 렌더 중 두 번 불러도 같은 값이 되도록 한 틱 안에서는 값을 유지한다.
  const current = Date.now();
  if (Math.abs(current - nowMs) >= REST_TICK_MS) nowMs = current;
  return nowMs;
}

const noSubscribe = () => () => {};

export interface RestTimerSession {
  id: UUID;
  restTimerEndsAt: IsoDateTime | null;
}

export interface RestTimerView {
  /** 돌고 있는 타이머의 종료 예정 시각. 대기면 `null` */
  endsAt: IsoDateTime | null;
  /** 남은 초(상한 3600). 대기면 `null` */
  remainingSec: number | null;
  /** 시트를 그릴지. 실행 중이거나 종료 화면일 때만 */
  sheetOpen: boolean;
  /** 시트 종료 화면 */
  finished: boolean;
  /** S-08 헤더 "휴식 끝" */
  notice: boolean;
  openSheet(): void;
  closeSheet(): void;
  /**
   * ±15초: `restTimerEndsAt`을 미루거나 앞당겨 저장한다. 남은 시간은 최대 3600초이고,
   * 0 이하가 되면 소리 없이 바로 종료로 처리한다(T6 5.2절).
   */
  adjust(direction: 1 | -1): Promise<void>;
  /** 건너뛰기: `restTimerEndsAt=null`, 시트 닫기, 소리 없음(T6 5.2절) */
  skip(): Promise<void>;
  /** 세션 종료·취소 뒤 표시 상태를 지우고 예약 알림을 취소한다(T6 4.6.3·4.6.4절) */
  clear(): void;
}

/**
 * S-08 휴식 타이머 (T6 4.4절). 0초가 되는 첫 순간 한 번 소리·진동을 내고 `restTimerEndsAt=null`을 저장한다.
 * 백그라운드에 있는 동안 지났거나 화면에 들어올 때 이미 지나 있으면 소리 없이 정리한다(T6 4.4.2절).
 */
export function useRestTimer(
  session: RestTimerSession | null,
  nextSetLabel: string | null,
  onSaveFailure: (error: unknown, retry: () => void) => void,
): RestTimerView {
  const platform = usePlatform();
  const notifier = useMemo(() => createRestTimerNotifier(platform), [platform]);
  const { sessions } = useRepositories();
  const { sheetOpen, finishedAt, noticeAt, handledEndsAt, openSheet, closeSheet, clearNotice } =
    useRestTimerStore();

  const sessionId = session?.id ?? null;
  const stored = session?.restTimerEndsAt ?? null;
  const endsAt = stored !== null && stored !== handledEndsAt ? stored : null;
  const ticking = endsAt !== null || finishedAt !== null || noticeAt !== null;
  const now = useSyncExternalStore(ticking ? subscribeNow : noSubscribe, getNow);
  const remainingSec = endsAt === null ? null : restRemainingSec(endsAt, now);

  /** 화면에 보이는 동안 남은 시간이 0보다 큰 것을 본 종료 예정 시각. 이 값만 소리를 낸다 */
  const watched = useRef<IsoDateTime | null>(null);
  const backgrounded = useRef(false);

  /** 종료 처리 1회. `null` 저장 실패는 다음 진입·복귀 때 다시 정리된다(T6 4.4.6절) */
  const settle = useCallback(
    (target: IsoDateTime, withAlert: boolean) => {
      const store = useRestTimerStore.getState();
      if (store.handledEndsAt === target || sessionId === null) return;
      if (withAlert) {
        store.finish(target, Date.now());
        notifier.alertInApp().catch((error: unknown) => {
          console.error('[rest] 종료 알림 실패', error);
        });
      } else {
        store.expire(target, Date.now());
      }
      sessions.setRestTimer(sessionId, null).catch((error: unknown) => {
        console.error('[rest] 휴식 타이머 정리 실패', error);
      });
    },
    [notifier, sessions, sessionId],
  );

  useEffect(() => {
    if (endsAt === null || remainingSec === null || backgrounded.current) return;
    if (remainingSec > 0) {
      watched.current = endsAt;
      return;
    }
    settle(endsAt, watched.current === endsAt);
  }, [endsAt, remainingSec, settle]);

  // 종료 화면은 5초, 헤더 "휴식 끝"은 3초 뒤 지운다. 남은 시간과 같은 시계를 쓴다.
  useEffect(() => {
    if (finishedAt !== null && now - finishedAt >= REST_FINISHED_AUTO_CLOSE_MS) closeSheet();
  }, [now, finishedAt, closeSheet]);
  useEffect(() => {
    if (noticeAt !== null && now - noticeAt >= REST_NOTICE_MS) clearNotice();
  }, [now, noticeAt, clearNotice]);

  // 백그라운드로 가면 소리를 내지 않고, 돌고 있으면 시스템 알림을 예약한다(웹은 아무 일도 없음, T6 AN-1).
  const latest = useRef({ endsAt, nextSetLabel });
  useEffect(() => {
    latest.current = { endsAt, nextSetLabel };
  });
  useEffect(
    () =>
      platform.appState.onBackground(() => {
        backgrounded.current = true;
        watched.current = null;
        const { endsAt: target, nextSetLabel: label } = latest.current;
        if (target === null) return;
        const body = label ? `다음 세트: ${label}` : REST_TEXTS.notificationNoNext;
        notifier.schedule(new Date(target), { title: REST_TEXTS.finished, body }).catch((error) => {
          console.error('[rest] 휴식 알림 예약 실패', error);
        });
      }),
    [platform, notifier],
  );

  // 포그라운드 복귀 (LC 6.2절 3·4번): 예약을 취소하고, 그사이 지났으면 소리 없이 정리한다.
  useForegroundTask(async () => {
    backgrounded.current = false;
    await notifier.cancel().catch((error: unknown) => {
      console.error('[rest] 휴식 알림 취소 실패', error);
    });
    const target = latest.current.endsAt;
    if (target !== null && restRemainingSec(target, Date.now()) === 0) settle(target, false);
  });

  // 저장이 화면에 반영되기 전에 다시 누르면 방금 저장한 값에서 이어 계산한다.
  const adjusting = useRef<{ from: IsoDateTime; to: IsoDateTime } | null>(null);
  const adjust = useCallback(
    async (direction: 1 | -1) => {
      if (sessionId === null || endsAt === null) return;
      const pending = adjusting.current;
      const base = pending?.from === endsAt ? pending.to : endsAt;
      const nowMs = Date.now();
      const nextMs = Math.min(
        Date.parse(base) + direction * REST_ADJUST_SEC * 1000,
        nowMs + REST_MAX_DISPLAY_SEC * 1000,
      );
      if (nextMs <= nowMs) {
        // 0 이하가 되면 바로 종료한다. 소리·진동 없이 정리하고 `null`을 저장한다(T6 5.2절, 4.4.2절).
        adjusting.current = null;
        settle(endsAt, false);
        return;
      }
      const next = new Date(nextMs).toISOString();
      adjusting.current = { from: endsAt, to: next };
      try {
        await sessions.setRestTimer(sessionId, next);
      } catch (error) {
        if (adjusting.current?.to === next) adjusting.current = null;
        onSaveFailure(error, () => {
          sessions.setRestTimer(sessionId, next).catch((retryError: unknown) => {
            console.error('[rest] 휴식 시간 조절 다시 저장 실패', retryError);
          });
        });
      }
    },
    [sessionId, endsAt, sessions, settle, onSaveFailure],
  );

  const skip = useCallback(async () => {
    if (sessionId === null || endsAt === null) return;
    const target = endsAt;
    const store = useRestTimerStore.getState();
    store.dismiss(target);
    const save = async () => {
      await sessions.setRestTimer(sessionId, null);
      await notifier.cancel().catch((error: unknown) => {
        console.error('[rest] 휴식 알림 취소 실패', error);
      });
    };
    try {
      await save();
    } catch (error) {
      store.undoDismiss(target);
      onSaveFailure(error, () => {
        store.dismiss(target);
        save().catch((retryError: unknown) => {
          store.undoDismiss(target);
          console.error('[rest] 건너뛰기 다시 저장 실패', retryError);
        });
      });
    }
  }, [sessionId, endsAt, sessions, notifier, onSaveFailure]);

  const clear = useCallback(() => {
    useRestTimerStore.getState().reset();
    notifier.cancel().catch((error: unknown) => {
      console.error('[rest] 휴식 알림 취소 실패', error);
    });
  }, [notifier]);

  return {
    endsAt,
    remainingSec,
    sheetOpen: sheetOpen && (endsAt !== null || finishedAt !== null),
    finished: finishedAt !== null,
    notice: noticeAt !== null,
    openSheet,
    closeSheet,
    adjust,
    skip,
    clear,
  };
}
