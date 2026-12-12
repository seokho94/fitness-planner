import { act, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../../../index.html?raw';
import { App } from '@/app/App';
import { createAppRuntime } from '@/app/runtime';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import { createFakePlatform } from '@/platform/fake';
import { THEME_COLOR } from '@/platform/web/systemUi';
import { createTestDb } from '@/test/db';
import {
  DARK_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  THEME_SWITCHING_CLASS,
  createThemeController,
  readThemePreference,
  resetThemeControllerForTest,
  startThemeController,
} from './themeController';
import { useTheme } from './useTheme';

/** prefers-color-scheme: dark를 흉내 내는 matchMedia. setDark()로 OS 테마 변경을 일으킨다. */
function createFakeMatchMedia(initialDark: boolean) {
  let matches = initialDark;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mql = {
    get matches() {
      return matches;
    },
    media: DARK_MEDIA_QUERY,
    onchange: null,
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;

  return {
    matchMedia: vi.fn((query: string) => {
      expect(query).toBe(DARK_MEDIA_QUERY);
      return mql;
    }),
    listenerCount: () => listeners.size,
    /** OS 다크 모드를 바꾸고 change 이벤트를 보낸다 */
    setDark(next: boolean) {
      matches = next;
      const event = { matches: next, media: DARK_MEDIA_QUERY } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
    /** change 이벤트 없이 값만 바꾼다(앱이 백그라운드일 때) */
    setDarkSilently(next: boolean) {
      matches = next;
    },
  };
}

const html = document.documentElement;
const immediateFrame = (cb: () => void) => cb();

/** index.html의 첫 화면 깜빡임 방지 인라인 스크립트를 그대로 실행한다. */
function runInlineThemeScript() {
  const match = /<script>([\s\S]*?)<\/script>/.exec(indexHtml);
  if (!match) throw new Error('index.html에 인라인 테마 스크립트가 없습니다.');
  new Function(match[1])();
}

function setUpThemeColorMetas() {
  document.head.innerHTML = `
    <meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#09090B" media="(prefers-color-scheme: dark)" />`;
}

function themeColorMetas() {
  return Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'));
}

beforeEach(() => {
  localStorage.clear();
  html.className = '';
  setUpThemeColorMetas();
});

afterEach(() => {
  resetThemeControllerForTest();
  vi.unstubAllGlobals();
  localStorage.clear();
  html.className = '';
  document.head.innerHTML = '';
});

describe('index.html 인라인 스크립트 (첫 화면 깜빡임 방지)', () => {
  it('themeController와 같은 저장 키를 쓴다', () => {
    expect(indexHtml).toContain(`'${THEME_STORAGE_KEY}'`);
    expect(indexHtml).toContain(THEME_COLOR.light);
    expect(indexHtml).toContain(THEME_COLOR.dark);
  });

  it('인라인 스크립트가 모듈 스크립트보다 앞에 있다', () => {
    expect(indexHtml.indexOf('<script>')).toBeLessThan(indexHtml.indexOf('type="module"'));
    expect(indexHtml.indexOf('<script>')).toBeLessThan(indexHtml.indexOf('</head>'));
  });

  it('fp.theme가 dark이면 시스템이 라이트여도 첫 렌더부터 다크이고 테마가 바뀌지 않는다', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const fake = createFakeMatchMedia(false);
    vi.stubGlobal('matchMedia', fake.matchMedia);

    runInlineThemeScript();

    // 앱 코드가 돌기 전에 이미 다크다
    expect(html).toHaveClass('dark');
    expect(themeColorMetas().map((m) => m.content)).toEqual(['#09090B', '#09090B']);
    expect(themeColorMetas().every((m) => !m.hasAttribute('media'))).toBe(true);

    // 이후 앱이 시작되고 첫 렌더를 해도 html class가 한 번도 바뀌지 않는다(깜빡임 없음)
    const classChanges: string[] = [];
    const observer = new MutationObserver((records) =>
      records.forEach(() => classChanges.push(html.className)),
    );
    observer.observe(html, { attributes: true, attributeFilter: ['class'] });

    const controller = startThemeController({ requestFrame: immediateFrame });
    const runtime = createAppRuntime(createFakePlatform(), {
      db: createTestDb(),
      prefs: createMemoryPrefs(),
    });
    render(createElement(App, { runtime }));
    await Promise.resolve();
    observer.disconnect();

    expect(classChanges).toEqual([]);
    expect(html).toHaveClass('dark');
    expect(controller.getState()).toEqual({ preference: 'dark', applied: 'dark' });
  });

  it('fp.theme가 없으면 system으로 보고 OS 테마를 따른다', () => {
    vi.stubGlobal('matchMedia', createFakeMatchMedia(true).matchMedia);
    runInlineThemeScript();
    expect(html).toHaveClass('dark');
  });

  it('허용값이 아니면 system으로 본다', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    vi.stubGlobal('matchMedia', createFakeMatchMedia(false).matchMedia);
    runInlineThemeScript();
    expect(html).not.toHaveClass('dark');
    expect(themeColorMetas().map((m) => m.content)).toEqual(['#FFFFFF', '#FFFFFF']);
  });
});

describe('readThemePreference', () => {
  it('키가 없거나 허용값이 아니거나 읽기가 실패하면 system', () => {
    expect(readThemePreference(localStorage)).toBe('system');
    localStorage.setItem(THEME_STORAGE_KEY, 'blue');
    expect(readThemePreference(localStorage)).toBe('system');
    expect(
      readThemePreference({
        getItem: () => {
          throw new Error('denied');
        },
      }),
    ).toBe('system');
    expect(readThemePreference(null)).toBe('system');
  });

  it('light·dark·system을 그대로 읽는다', () => {
    for (const value of ['light', 'dark', 'system'] as const) {
      localStorage.setItem(THEME_STORAGE_KEY, value);
      expect(readThemePreference(localStorage)).toBe(value);
    }
  });
});

describe('themeController', () => {
  it('fp.theme가 system이면 OS 다크 모드 변경을 즉시 반영한다', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'system');
    const fake = createFakeMatchMedia(false);
    const setStatusBarStyle = vi.fn();
    const controller = createThemeController({
      matchMedia: fake.matchMedia,
      setStatusBarStyle,
      requestFrame: immediateFrame,
    });
    const listener = vi.fn();
    controller.subscribe(listener);

    expect(html).not.toHaveClass('dark');
    expect(setStatusBarStyle).toHaveBeenLastCalledWith('light');

    fake.setDark(true);
    expect(html).toHaveClass('dark');
    expect(controller.getState()).toEqual({ preference: 'system', applied: 'dark' });
    expect(setStatusBarStyle).toHaveBeenLastCalledWith('dark');
    expect(listener).toHaveBeenCalledTimes(1);

    fake.setDark(false);
    expect(html).not.toHaveClass('dark');
    expect(setStatusBarStyle).toHaveBeenLastCalledWith('light');
    expect(listener).toHaveBeenCalledTimes(2);

    controller.dispose();
    expect(fake.listenerCount()).toBe(0);
  });

  it('light·dark를 고르면 OS 테마 변경을 무시한다', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const fake = createFakeMatchMedia(false);
    const controller = createThemeController({
      matchMedia: fake.matchMedia,
      setStatusBarStyle: vi.fn(),
      requestFrame: immediateFrame,
    });

    fake.setDark(true);
    expect(html).not.toHaveClass('dark');
    expect(controller.getState().applied).toBe('light');
    controller.dispose();
  });

  it('선택값을 바꾸면 저장하고 바로 적용하며 theme-color meta를 바꾼다', () => {
    const fake = createFakeMatchMedia(false);
    const controller = createThemeController({
      matchMedia: fake.matchMedia,
      requestFrame: immediateFrame,
    });

    expect(controller.setPreference('dark')).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(html).toHaveClass('dark');
    expect(html).not.toHaveClass(THEME_SWITCHING_CLASS);
    expect(themeColorMetas().map((m) => m.content)).toEqual(['#09090B', '#09090B']);

    // system을 고르면 키를 지우지 않고 system을 쓴다
    controller.setPreference('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(html).not.toHaveClass('dark');
    expect(themeColorMetas().map((m) => m.content)).toEqual(['#FFFFFF', '#FFFFFF']);
    controller.dispose();
  });

  it('바꾸는 순간에는 색 전환을 막는 클래스를 한 프레임 동안 붙인다', () => {
    const frames: Array<() => void> = [];
    const controller = createThemeController({
      matchMedia: createFakeMatchMedia(false).matchMedia,
      setStatusBarStyle: vi.fn(),
      requestFrame: (cb) => frames.push(cb),
    });

    controller.setPreference('dark');
    expect(html).toHaveClass(THEME_SWITCHING_CLASS);
    frames.forEach((cb) => cb());
    expect(html).not.toHaveClass(THEME_SWITCHING_CLASS);
    controller.dispose();
  });

  it('저장에 실패해도 이번 실행에는 적용하고 false를 돌려준다', () => {
    const controller = createThemeController({
      storage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
      matchMedia: createFakeMatchMedia(false).matchMedia,
      setStatusBarStyle: vi.fn(),
      requestFrame: immediateFrame,
    });

    expect(controller.setPreference('dark')).toBe(false);
    expect(html).toHaveClass('dark');
    controller.dispose();
  });

  it('change 이벤트를 놓쳐도 refreshSystemTheme()으로 다시 맞춘다', () => {
    const fake = createFakeMatchMedia(false);
    const controller = createThemeController({
      matchMedia: fake.matchMedia,
      setStatusBarStyle: vi.fn(),
      requestFrame: immediateFrame,
    });

    fake.setDarkSilently(true);
    expect(html).not.toHaveClass('dark');
    controller.refreshSystemTheme();
    expect(html).toHaveClass('dark');
    controller.dispose();
  });

  it('matchMedia가 없으면 시스템 테마를 라이트로 본다', () => {
    const controller = createThemeController({
      matchMedia: null,
      setStatusBarStyle: vi.fn(),
      requestFrame: immediateFrame,
    });
    expect(controller.getState()).toEqual({ preference: 'system', applied: 'light' });
    controller.dispose();
  });
});

describe('useTheme', () => {
  function ThemeProbe() {
    const { preference, applied } = useTheme();
    return createElement('p', null, `${preference}:${applied}`);
  }

  it('OS 다크 모드 변경이 화면에 즉시 반영된다', () => {
    const fake = createFakeMatchMedia(false);
    startThemeController({
      matchMedia: fake.matchMedia,
      setStatusBarStyle: vi.fn(),
      requestFrame: immediateFrame,
    });
    render(createElement(ThemeProbe));
    expect(screen.getByText('system:light')).toBeInTheDocument();

    act(() => fake.setDark(true));
    expect(screen.getByText('system:dark')).toBeInTheDocument();
  });
});
