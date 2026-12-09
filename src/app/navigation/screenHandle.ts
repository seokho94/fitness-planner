import { useMatches, useResolvedPath, type Params, type UIMatch } from 'react-router-dom';

export type ScreenId =
  | 'S-01'
  | 'S-02'
  | 'S-03'
  | 'S-04'
  | 'S-05'
  | 'S-06'
  | 'S-07'
  | 'S-08'
  | 'S-10'
  | 'S-11'
  | 'S-12'
  | 'S-13'
  | 'S-14'
  | 'S-15'
  | 'S-16';

/** 라우트 `handle`에 두는 화면 정보 (IA 1.2절, 1.3절, 2.1절, 2.4절) */
export interface ScreenHandle {
  screen: ScreenId;
  title: string;
  /** IA 1.2절 탭 바 표시 여부 */
  tabBar: boolean;
  /** S-08처럼 모든 폭에서 내비게이션(하단 탭·사이드 내비)을 숨긴다 (IA 1.3절) */
  hideAllNav?: boolean;
  /** 2.1절 경로의 부모 경로. 없으면 탭 루트(헤더 뒤로 버튼 없음) */
  parent?: (params: Params) => string;
  /** 이동 기록과 상관없이 항상 부모로 간다. S-08·S-10 → 홈 (IA 2.4절) */
  alwaysParent?: boolean;
  /** `alwaysParent`일 때 부모로 replace 이동한다. S-10 뒤로 → 홈 replace (T6 3.3절) */
  replaceToParent?: boolean;
}

export type ScreenMatch = UIMatch<unknown, ScreenHandle>;

function isScreenMatch(match: UIMatch): match is ScreenMatch {
  const handle = match.handle as Partial<ScreenHandle> | undefined;
  return typeof handle?.screen === 'string';
}

function trimTrailingSlash(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/** 지금 보이는 가장 깊은 화면. 탭 바 표시 규칙은 이것으로 정한다. */
export function useCurrentScreen(): ScreenMatch | undefined {
  const matches = useMatches();
  return matches.filter(isScreenMatch).at(-1);
}

/**
 * 이 컴포넌트를 그리는 라우트 자신의 화면.
 * 선택 모드 S-02가 열려 있어도 부모(S-06, S-08)는 자기 화면 정보를 받는다.
 */
export function useOwnScreen(): ScreenMatch | undefined {
  const matches = useMatches();
  const own = trimTrailingSlash(useResolvedPath('.').pathname);
  return matches
    .filter(isScreenMatch)
    .findLast((match) => trimTrailingSlash(match.pathname) === own);
}
