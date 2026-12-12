import type { BackButtonPort } from '../types';

/**
 * 웹에는 하드웨어 뒤로 버튼이 없다. 구독만 받고 호출하지 않는다(PI 4.1절).
 * 브라우저 뒤로는 React Router(popstate)가, ESC는 오버레이 컴포넌트가 처리한다.
 */
export function createWebBackButton(): BackButtonPort {
  return {
    onBack: () => () => {},
    // 웹 페이지는 스스로 닫을 수 없다.
    exitApp: async () => {},
  };
}
