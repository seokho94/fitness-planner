// 화면 테마 적용 (T9 data-io-settings.md 5.5절, F-SE-01 적용부).
// 첫 페인트 전 적용은 index.html 인라인 스크립트가 하고, 이후 변경은 이 모듈 한 곳이 맡는다.
import { setStatusBarStyle as setWebStatusBarStyle } from '@/platform/web/systemUi';

/** index.html 인라인 스크립트와 같은 키여야 한다(themeController.test.ts에서 확인). */
export const THEME_STORAGE_KEY = 'fp.theme';
export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
/** 테마를 바꾸는 한 프레임 동안 색 전환을 끄는 클래스 (globals.css) */
export const THEME_SWITCHING_CLASS = 'fp-theme-switching';

/** 테마 선택값 */
export type ThemePreference = 'system' | 'light' | 'dark';
/** 실제로 그리는 테마 */
export type AppliedTheme = 'light' | 'dark';

export interface ThemeState {
  preference: ThemePreference;
  applied: AppliedTheme;
}

export interface ThemeControllerOptions {
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  matchMedia?: ((query: string) => MediaQueryList) | null;
  root?: HTMLElement;
  /** Platform systemUi.setStatusBarStyle. 기본은 웹 구현(theme-color meta) */
  setStatusBarStyle?: (style: AppliedTheme) => Promise<void> | void;
  requestFrame?: (cb: () => void) => void;
}

export interface ThemeController {
  getState(): ThemeState;
  /** 선택값을 저장하고 바로 적용한다. 저장에 실패해도 이번 실행에는 적용하고 false를 돌려준다. */
  setPreference(preference: ThemePreference): boolean;
  /** 시스템 테마를 다시 읽는다. change 이벤트가 오지 않는 환경 대비(앱 복귀 시, T9 5.5.4절) */
  refreshSystemTheme(): void;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** 키가 없거나, 허용값이 아니거나, 읽기가 실패하면 모두 system (T9 5.5.2절) */
export function readThemePreference(
  storage: Pick<Storage, 'getItem'> | null | undefined,
): ThemePreference {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return isThemePreference(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

export function resolveAppliedTheme(
  preference: ThemePreference,
  systemDark: boolean,
): AppliedTheme {
  if (preference === 'system') return systemDark ? 'dark' : 'light';
  return preference;
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function defaultMatchMedia(): ((query: string) => MediaQueryList) | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia.bind(window)
    : null;
}

export function createThemeController(options: ThemeControllerOptions = {}): ThemeController {
  const storage = options.storage === undefined ? safeLocalStorage() : options.storage;
  const matchMedia = options.matchMedia === undefined ? defaultMatchMedia() : options.matchMedia;
  const root = options.root ?? document.documentElement;
  const setStatusBarStyle: NonNullable<ThemeControllerOptions['setStatusBarStyle']> =
    options.setStatusBarStyle ?? ((style) => setWebStatusBarStyle(style));
  const requestFrame: NonNullable<ThemeControllerOptions['requestFrame']> =
    options.requestFrame ??
    ((cb: () => void) =>
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => cb()) : cb());

  const mql = matchMedia ? matchMedia(DARK_MEDIA_QUERY) : null;
  const listeners = new Set<() => void>();

  let preference = readThemePreference(storage);
  let systemDark = mql?.matches ?? false;
  let state: ThemeState = { preference, applied: resolveAppliedTheme(preference, systemDark) };

  const apply = (withTransitionGuard: boolean) => {
    const applied = resolveAppliedTheme(preference, systemDark);
    const changed = applied !== state.applied || preference !== state.preference;
    state = { preference, applied };

    if (root.classList.contains('dark') !== (applied === 'dark')) {
      if (withTransitionGuard) {
        root.classList.add(THEME_SWITCHING_CLASS);
        requestFrame(() => root.classList.remove(THEME_SWITCHING_CLASS));
      }
      root.classList.toggle('dark', applied === 'dark');
    }
    void Promise.resolve(setStatusBarStyle(applied)).catch(() => undefined);
    if (changed) listeners.forEach((listener) => listener());
  };

  // 리스너는 시작할 때 한 번 등록하고 선택값이 system일 때만 반응한다 (T9 5.5.4절).
  const onSystemChange = (event: MediaQueryListEvent) => {
    systemDark = event.matches;
    if (preference === 'system') apply(true);
  };
  mql?.addEventListener('change', onSystemChange);

  // 첫 렌더 후 적용(인라인 스크립트와 같은 결과라 클래스는 보통 그대로다).
  apply(false);

  return {
    getState: () => state,
    setPreference(next) {
      preference = next;
      let saved = true;
      try {
        if (!storage) throw new Error('localStorage를 쓸 수 없습니다.');
        storage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        saved = false;
      }
      apply(true);
      return saved;
    },
    refreshSystemTheme() {
      if (!mql) return;
      const next = mql.matches;
      if (next === systemDark) return;
      systemDark = next;
      if (preference === 'system') apply(true);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      mql?.removeEventListener('change', onSystemChange);
      listeners.clear();
    },
  };
}

let instance: ThemeController | null = null;

/** 앱 시작 때 한 번 부른다(main.tsx). 이미 시작했으면 같은 인스턴스를 돌려준다. */
export function startThemeController(options?: ThemeControllerOptions): ThemeController {
  instance ??= createThemeController(options);
  return instance;
}

export function getThemeController(): ThemeController {
  return startThemeController();
}

/** 테스트 전용 */
export function resetThemeControllerForTest(): void {
  instance?.dispose();
  instance = null;
}
