import { useCallback } from 'react';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import { useOwnScreen, type ScreenMatch } from './screenHandle';

/**
 * 앱 안 이동 기록이 있는지. 브라우저 라우터는 history.state.idx(0부터)를 쓰고,
 * 그 값이 없으면(메모리 라우터) 첫 위치의 key가 'default'인 점으로 판단한다.
 */
export function hasAppHistory(location: Location): boolean {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  if (typeof idx === 'number') return idx > 0;
  return location.key !== 'default';
}

/** IA 2.4절 헤더 뒤로 규칙. 기록이 있으면 navigate(-1), 없으면(딥 링크·새로고침) 부모 경로로 대체 이동한다. */
export function useNavigateBack(): (match: ScreenMatch) => void {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (match: ScreenMatch) => {
      const { parent, alwaysParent, replaceToParent } = match.handle;
      if (!parent) return;
      const to = parent(match.params);
      if (alwaysParent) {
        void navigate(to, { replace: replaceToParent ?? false });
      } else if (hasAppHistory(location)) {
        void navigate(-1);
      } else {
        void navigate(to, { replace: true });
      }
    },
    [navigate, location],
  );
}

/** 헤더 뒤로 버튼 핸들러. 탭 루트(부모 없음)면 undefined라 버튼을 그리지 않는다. */
export function useHeaderBack(): (() => void) | undefined {
  const own = useOwnScreen();
  const navigateBack = useNavigateBack();
  if (!own?.handle.parent) return undefined;
  return () => navigateBack(own);
}
