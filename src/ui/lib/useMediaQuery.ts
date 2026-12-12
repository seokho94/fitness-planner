import { useCallback, useSyncExternalStore } from 'react';

/** Tailwind `md` 중단점 (IA 1.3절) */
export const MD_UP_QUERY = '(min-width: 48rem)';

function getMediaQueryList(query: string): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query)
    : null;
}

/** 미디어 쿼리 일치 여부. matchMedia가 없으면 false(모바일 기준) */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = getMediaQueryList(query);
      mql?.addEventListener('change', onChange);
      return () => mql?.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => getMediaQueryList(query)?.matches ?? false,
    () => false,
  );
}
