import { describe, expect, it } from 'vitest';
import { createFakePlatform } from '@/platform/fake';
import {
  createRestTimerNotifier,
  REST_ALERT_VIBRATE_MS,
  REST_TIMER_NOTIFICATION_ID,
} from './restTimerNotifier';

describe('createRestTimerNotifier', () => {
  it('고정 id로 예약하고 다시 예약하면 바꾼다', async () => {
    const fake = createFakePlatform({ notificationPermission: 'granted' });
    const notifier = createRestTimerNotifier(fake);
    const endsAt = new Date('2026-10-02T10:00:00Z');

    await notifier.schedule(new Date('2026-10-02T09:59:00Z'), { title: 'a', body: 'b' });
    await notifier.schedule(endsAt, { title: '휴식이 끝났어요', body: '운동을 이어가세요' });

    expect(fake.notifications.scheduled).toEqual([
      {
        id: REST_TIMER_NOTIFICATION_ID,
        at: endsAt,
        channelId: 'rest-timer',
        route: '/workout',
        title: '휴식이 끝났어요',
        body: '운동을 이어가세요',
      },
    ]);

    await notifier.cancel();
    expect(fake.notifications.scheduled).toEqual([]);
  });

  it('alertInApp은 진동과 알림음을 함께 낸다', async () => {
    const fake = createFakePlatform();

    await createRestTimerNotifier(fake).alertInApp();

    expect(fake.haptics.vibrations).toEqual([REST_ALERT_VIBRATE_MS]);
    expect(fake.sound.played).toBe(1);
  });

  it('requestPermission은 granted가 아니면 denied로 줄인다', async () => {
    const fake = createFakePlatform({ notificationPermission: 'unsupported' });
    const notifier = createRestTimerNotifier(fake);

    await expect(notifier.permissionState()).resolves.toBe('unsupported');
    await expect(notifier.requestPermission()).resolves.toBe('denied');
  });
});
