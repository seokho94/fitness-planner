import { describe, expect, it } from 'vitest';
import type { ScheduleNotificationInput } from '../types';
import { createFakePlatform } from './index';

const note = (id: number, title = ''): ScheduleNotificationInput => ({
  id,
  at: new Date(0),
  title,
  body: '',
  channelId: 'rest-timer',
});

describe('createFakePlatform', () => {
  it('기본값은 모두 지원·허용 상태다', async () => {
    const fake = createFakePlatform();

    await expect(fake.notifications.permissionState()).resolves.toBe('granted');
    await expect(
      fake.files.exportFile({ fileName: 'a.json', mimeType: 'application/json', content: '{}' }),
    ).resolves.toBe('saved');
    expect(fake.wakeLock.isSupported()).toBe(true);
    await expect(fake.storage.requestPersist()).resolves.toBe(true);
    await expect(fake.storage.status()).resolves.toBe('persisted');
  });

  it('호출을 기록하고 포트별 상태를 남긴다', async () => {
    const fake = createFakePlatform();

    await fake.haptics.vibrate(500);
    await fake.sound.playAlert();
    await fake.wakeLock.keepAwake();
    await fake.notifications.schedule(note(1, 'a'));
    await fake.notifications.schedule(note(1, 'c'));

    expect(fake.calls).toEqual([
      'haptics.vibrate',
      'sound.playAlert',
      'wakeLock.keepAwake',
      'notifications.schedule',
      'notifications.schedule',
    ]);
    expect(fake.haptics.vibrations).toEqual([500]);
    expect(fake.sound.played).toBe(1);
    expect(fake.wakeLock.awake).toBe(true);
    expect(fake.notifications.scheduled).toHaveLength(1);
    expect(fake.notifications.scheduled[0].title).toBe('c');
  });

  it('권한이 prompt면 requestPermission 결과로 바뀌고, granted가 아니면 예약하지 않는다', async () => {
    const fake = createFakePlatform({
      notificationPermission: 'prompt',
      requestPermissionResult: 'denied',
    });

    await expect(fake.notifications.requestPermission()).resolves.toBe('denied');
    await expect(fake.notifications.schedule(note(1))).resolves.toBe(false);
    expect(fake.notifications.requested).toBe(1);

    // 테스트가 상태를 직접 바꿀 수 있다(NP-7: OS 설정에서 켬).
    fake.notifications.permission = 'granted';
    await expect(fake.notifications.permissionState()).resolves.toBe('granted');
  });

  it('이벤트는 테스트가 직접 발생시킨다', () => {
    const fake = createFakePlatform();
    const seen: string[] = [];

    fake.appState.onForeground(() => seen.push('fg'));
    const offBg = fake.appState.onBackground(() => seen.push('bg'));
    fake.notifications.onTap((route) => seen.push(`tap:${route}`));
    fake.appState.emitBackground();
    fake.appState.emitForeground();
    offBg();
    fake.appState.emitBackground();
    fake.notifications.emitTap('/workout');

    expect(seen).toEqual(['bg', 'fg', 'tap:/workout']);
  });

  it('뒤로 가기는 스택 위부터 부르고 모두 pass면 기본 동작을 기록한다', () => {
    const fake = createFakePlatform();
    const order: string[] = [];

    fake.backButton.onBack(() => {
      order.push('bottom');
      return 'pass';
    });
    const offTop = fake.backButton.onBack(() => {
      order.push('top');
      return 'handled';
    });

    fake.backButton.press();
    expect(order).toEqual(['top']);
    expect(fake.backButton.defaultActions).toBe(0);

    offTop();
    fake.backButton.press();
    expect(order).toEqual(['top', 'bottom']);
    expect(fake.backButton.defaultActions).toBe(1);
  });

  it('failOn에 넣은 메서드는 호출을 기록한 뒤 reject한다', async () => {
    const fake = createFakePlatform({ failOn: ['notifications.schedule'] });

    await expect(fake.notifications.schedule(note(1))).rejects.toThrow();
    expect(fake.calls).toEqual(['notifications.schedule']);
    expect(fake.notifications.scheduled).toEqual([]);
  });
});
