import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWebPlatform } from './index';
import { createWebAppInfo } from './appInfo';
import { createWebAppState, FOREGROUND_DEDUPE_MS } from './appState';
import { createWebFiles } from './files';
import { createWebHaptics } from './haptics';
import { createWebNotifications } from './notifications';
import { createWebStorage } from './storage';
import { THEME_COLOR } from './systemUi';
import { createWebSystemUi } from './systemUiPort';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('웹 notifications', () => {
  it('권한 조회·요청이 모두 unsupported를 돌려주고 예약은 하지 않는다', async () => {
    const notifications = createWebNotifications();

    await expect(notifications.permissionState()).resolves.toBe('unsupported');
    await expect(notifications.requestPermission()).resolves.toBe('unsupported');
    await expect(
      notifications.schedule({
        id: 1,
        at: new Date(),
        title: 't',
        body: 'b',
        channelId: 'rest-timer',
      }),
    ).resolves.toBe(false);
  });
});

describe('웹 files', () => {
  it('JSON 문자열을 지정한 파일명의 a[download]로 내려받는다', async () => {
    // jsdom에는 createObjectURL·revokeObjectURL이 없다.
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:fake-url');
    const revokeObjectURL = vi.fn<(url: string) => void>();
    const fakeWindow = Object.create(window) as Window & typeof globalThis;
    Object.defineProperty(fakeWindow, 'URL', { value: { createObjectURL, revokeObjectURL } });
    Object.defineProperty(fakeWindow, 'document', { value: document });
    Object.defineProperty(fakeWindow, 'setTimeout', {
      value: (fn: () => void, ms?: number) => window.setTimeout(fn, ms),
    });
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
    vi.useFakeTimers();

    const result = await createWebFiles(fakeWindow).exportFile({
      fileName: 'fitness-backup-20261002.json',
      mimeType: 'application/json',
      content: '{"version":1}',
    });

    expect(result).toBe('saved');
    expect(clicked).toHaveLength(1);
    expect(clicked[0].getAttribute('download')).toBe('fitness-backup-20261002.json');
    expect(clicked[0].href).toBe('blob:fake-url');

    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toContain('application/json');
    await expect(blob.text()).resolves.toBe('{"version":1}');

    // 클릭 후 링크는 문서에서 빠지고, URL은 다음 틱에 해제된다.
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake-url');
  });
});

describe('웹 storage', () => {
  it('navigator.storage가 없으면 unsupported·false·null', async () => {
    const storage = createWebStorage(() => undefined);

    await expect(storage.status()).resolves.toBe('unsupported');
    await expect(storage.requestPersist()).resolves.toBe(false);
    await expect(storage.estimate()).resolves.toBeNull();
  });

  it('StorageManager가 있으면 결과를 포트 형태로 바꾼다', async () => {
    const manager = {
      persisted: vi.fn(async () => false),
      persist: vi.fn(async () => true),
      estimate: vi.fn(async () => ({ usage: 100, quota: 1000 })),
    } as unknown as StorageManager;
    const storage = createWebStorage(() => manager);

    await expect(storage.status()).resolves.toBe('not-persisted');
    await expect(storage.requestPersist()).resolves.toBe(true);
    await expect(storage.estimate()).resolves.toEqual({ usageBytes: 100, quotaBytes: 1000 });
  });

  it('persist()가 reject해도 false를 돌려준다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const manager = {
      persist: vi.fn(async () => {
        throw new Error('boom');
      }),
    } as unknown as StorageManager;

    await expect(createWebStorage(() => manager).requestPersist()).resolves.toBe(false);
  });
});

describe('웹 haptics', () => {
  it('navigator.vibrate가 있으면 부르고, impact는 짧은 진동으로 근사한다', async () => {
    const vibrate = vi.fn(() => true);
    const haptics = createWebHaptics({ vibrate } as unknown as Navigator);

    await haptics.vibrate(500);
    await haptics.impact('heavy');

    expect(vibrate.mock.calls).toEqual([[500], [30]]);
  });

  it('navigator.vibrate가 없으면 아무 일도 하지 않는다', async () => {
    await expect(createWebHaptics({} as Navigator).vibrate(500)).resolves.toBeUndefined();
  });
});

describe('웹 appState', () => {
  it('visibilitychange·pageshow로 알리고 500ms 안 중복 복귀는 무시한다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-02T00:00:00Z'));
    let visibility: DocumentVisibilityState = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    const appState = createWebAppState();
    const onForeground = vi.fn();
    const onBackground = vi.fn();
    const offForeground = appState.onForeground(onForeground);
    appState.onBackground(onBackground);

    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onBackground).toHaveBeenCalledTimes(1);

    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(onForeground).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(FOREGROUND_DEDUPE_MS);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(onForeground).toHaveBeenCalledTimes(2);

    offForeground();
    vi.advanceTimersByTime(FOREGROUND_DEDUPE_MS);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onForeground).toHaveBeenCalledTimes(2);

    // 문서 객체에 붙인 getter를 지워 Document.prototype 값으로 되돌린다.
    Reflect.deleteProperty(document, 'visibilityState');
  });
});

describe('웹 appInfo·systemUi·backButton', () => {
  it('appInfo는 빌드 상수로 버전을 돌려준다', async () => {
    await expect(createWebAppInfo().get()).resolves.toEqual({
      version: __APP_VERSION__,
      build: __APP_BUILD__,
      platform: 'web',
    });
  });

  it('setStatusBarStyle은 theme-color 메타 값을 바꾼다', async () => {
    const systemUi = createWebSystemUi();

    await systemUi.setStatusBarStyle('dark');
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    expect(meta?.content).toBe(THEME_COLOR.dark);

    await systemUi.setStatusBarStyle('light');
    expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
    expect(meta?.content).toBe(THEME_COLOR.light);

    await expect(systemUi.getSafeAreaInsets()).resolves.toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it('backButton은 no-op이고 해제 함수를 돌려준다', async () => {
    const platform = createWebPlatform();
    const handler = vi.fn(() => 'handled' as const);

    const off = platform.backButton.onBack(handler);
    expect(typeof off).toBe('function');
    off();
    await expect(platform.backButton.exitApp()).resolves.toBeUndefined();
    expect(handler).not.toHaveBeenCalled();
  });
});
