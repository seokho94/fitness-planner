import type { AppStatePort, Unsubscribe } from '../types';

/** visibilitychange와 pageshow가 함께 오는 경우 등 중복 복귀 이벤트를 무시하는 간격(LC 6.1절) */
export const FOREGROUND_DEDUPE_MS = 500;

/**
 * visibilitychange(visible/hidden)와 pageshow(persisted=true)로 앱 상태를 알린다(PI 4.2절).
 * DOM 리스너는 구독자가 있을 때만 붙인다.
 */
export function createWebAppState(win: Window = window): AppStatePort {
  const doc = win.document;
  const foreground = new Set<() => void>();
  const background = new Set<() => void>();
  let lastForegroundAt = Number.NEGATIVE_INFINITY;
  let attached = false;

  const emitForeground = () => {
    const now = Date.now();
    if (now - lastForegroundAt < FOREGROUND_DEDUPE_MS) return;
    lastForegroundAt = now;
    for (const cb of [...foreground]) safeCall(cb);
  };

  const emitBackground = () => {
    for (const cb of [...background]) safeCall(cb);
  };

  const onVisibilityChange = () => {
    if (doc.visibilityState === 'visible') emitForeground();
    else if (doc.visibilityState === 'hidden') emitBackground();
  };

  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) emitForeground();
  };

  const sync = () => {
    const needed = foreground.size + background.size > 0;
    if (needed && !attached) {
      doc.addEventListener('visibilitychange', onVisibilityChange);
      win.addEventListener('pageshow', onPageShow);
      attached = true;
    } else if (!needed && attached) {
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      win.removeEventListener('pageshow', onPageShow);
      attached = false;
    }
  };

  const subscribe = (set: Set<() => void>, cb: () => void): Unsubscribe => {
    set.add(cb);
    sync();
    return () => {
      set.delete(cb);
      sync();
    };
  };

  return {
    onForeground: (cb) => subscribe(foreground, cb),
    onBackground: (cb) => subscribe(background, cb),
  };
}

function safeCall(cb: () => void) {
  try {
    cb();
  } catch (error) {
    console.error('[platform] appState 콜백 오류', error);
  }
}
