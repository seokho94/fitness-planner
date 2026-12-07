import type { NotificationPort } from '../types';

/**
 * 1단계 웹은 백그라운드 탭 알림을 보내지 않는다(T6 4.4.4절, PI 4.3절).
 * 모든 권한 조회는 'unsupported'이고 예약·취소·탭 구독은 아무 일도 하지 않는다.
 */
export function createWebNotifications(): NotificationPort {
  return {
    permissionState: async () => 'unsupported',
    requestPermission: async () => 'unsupported',
    schedule: async () => false,
    cancel: async () => {},
    onTap: () => () => {},
  };
}
