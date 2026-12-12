import { useBlocker, useResolvedPath } from 'react-router-dom';

function isWithin(pathname: string, base: string): boolean {
  const root = base.replace(/\/+$/, '');
  return pathname === root || pathname.startsWith(`${root}/`);
}

export interface UnsavedChangesBlocker {
  /** '변경 사항을 버릴까요?' 다이얼로그를 띄울 때 */
  open: boolean;
  /** 버리기: 막았던 이동을 이어 간다 */
  discard: () => void;
  /** 취소: 폼에 남는다 */
  keepEditing: () => void;
}

/**
 * 저장하지 않은 변경이 있는 폼(S-04, S-06, S-15)에서 화면 이동을 막는다 (IA 2.4절).
 * 폼 경로 아래로의 이동(선택 모드 S-02 자식 라우트)은 폼이 유지되므로 막지 않는다.
 */
export function useUnsavedChangesBlocker(isDirty: boolean): UnsavedChangesBlocker {
  const formPath = useResolvedPath('.').pathname;
  const blocker = useBlocker(
    ({ nextLocation }) => isDirty && !isWithin(nextLocation.pathname, formPath),
  );

  return {
    open: blocker.state === 'blocked',
    discard: () => blocker.proceed?.(),
    keepEditing: () => blocker.reset?.(),
  };
}
