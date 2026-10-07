// Platform systemUi 웹 구현 중 상태 바 부분 (platform-interface.md 4.9절, T9 5.5.5절).
// SystemUiPort 전체는 Platform 인터페이스 작업에서 이 함수를 묶어 만든다.

export type StatusBarStyle = 'light' | 'dark';

/** `--background` HEX (디자인 토큰 3.2절). index.html 인라인 스크립트와 같은 값이어야 한다. */
export const THEME_COLOR: Record<StatusBarStyle, string> = {
  light: '#FFFFFF',
  dark: '#09090B',
};

/**
 * `<meta name="theme-color">`를 적용 테마의 바탕색으로 바꾼다.
 * index.html의 media 속성 2개짜리 기본값은 media를 지워 선택값을 따르게 한다.
 */
export function setStatusBarStyle(style: StatusBarStyle, doc: Document = document): Promise<void> {
  const metas = doc.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  metas.forEach((meta) => {
    meta.removeAttribute('media');
    meta.setAttribute('content', THEME_COLOR[style]);
  });
  return Promise.resolve();
}
