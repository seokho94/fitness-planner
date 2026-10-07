import type { NotificationPermission, Platform } from '@/platform/types';

/** 휴식 알림 고정 id. 예약은 항상 기존 것을 바꾼다(T6 AN-2). */
export const REST_TIMER_NOTIFICATION_ID = 1001;
/** 알림을 눌렀을 때 이동할 경로(T6 AN-6) */
export const REST_TIMER_ROUTE = '/workout';
/** 앱 안 종료 알림 진동 길이(T6 AN-9) */
export const REST_ALERT_VIBRATE_MS = 500;

/** T6 4.4.4절 인터페이스. 화면·세션 서비스는 이것만 부른다. */
export interface RestTimerNotifier {
  /** 종료 예정 시각에 시스템 알림을 예약한다. 이미 있으면 바꾼다. */
  schedule(endsAt: Date, content: { title: string; body: string }): Promise<void>;
  /** 예약된 휴식 알림을 취소한다. 없으면 아무 일도 하지 않는다. */
  cancel(): Promise<void>;
  /** 앱 화면에 있을 때 종료 시 소리·진동 */
  alertInApp(): Promise<void>;
  permissionState(): Promise<NotificationPermission>;
  requestPermission(): Promise<'granted' | 'denied'>;
}

/**
 * Platform 포트 조합으로 RestTimerNotifier를 만든다(PI 3.9절 뼈대).
 * 권한 1회 요청·거부 안내 1회 규칙은 여기서 다루지 않는다(PI 5장 ensureRestNotificationPermission()).
 */
export function createRestTimerNotifier(p: Platform): RestTimerNotifier {
  return {
    schedule: (endsAt, content) =>
      p.notifications
        .schedule({
          id: REST_TIMER_NOTIFICATION_ID,
          at: endsAt,
          channelId: 'rest-timer',
          route: REST_TIMER_ROUTE,
          ...content,
        })
        .then(() => undefined),
    cancel: () => p.notifications.cancel(REST_TIMER_NOTIFICATION_ID),
    alertInApp: async () => {
      await Promise.all([p.haptics.vibrate(REST_ALERT_VIBRATE_MS), p.sound.playAlert()]);
    },
    permissionState: () => p.notifications.permissionState(),
    requestPermission: async () =>
      (await p.notifications.requestPermission()) === 'granted' ? 'granted' : 'denied',
  };
}
