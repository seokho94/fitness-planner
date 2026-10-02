import type { SafeAreaInsets, StatusBarStyle, SystemUiPort } from '../types';

/** 적용 테마별 --background HEX (T9 5.5.5절) */
export const THEME_COLOR: Record<StatusBarStyle, string> = {
  light: '#FFFFFF',
  dark: '#09090B',
};

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/**
 * 웹은 <meta name="theme-color">만 바꿀 수 있다(아이콘 색은 바꿀 수 없음, PI 4.9절).
 * 안전 영역은 env(safe-area-inset-*)를 숨은 요소의 계산된 스타일로 읽는다.
 */
export function createWebSystemUi(win: Window = window): SystemUiPort {
  const doc = win.document;

  return {
    async setStatusBarStyle(style) {
      try {
        let meta = doc.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
        if (!meta) {
          meta = doc.createElement('meta');
          meta.name = 'theme-color';
          doc.head.appendChild(meta);
        }
        meta.content = THEME_COLOR[style];
      } catch (error) {
        console.error('[platform] theme-color 변경 실패', error);
      }
    },

    async getSafeAreaInsets() {
      const insets: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 };
      try {
        const probe = doc.createElement('div');
        probe.style.position = 'fixed';
        probe.style.visibility = 'hidden';
        probe.style.pointerEvents = 'none';
        for (const side of SIDES) {
          probe.style.setProperty(`padding-${side}`, `env(safe-area-inset-${side}, 0px)`);
        }
        doc.body.appendChild(probe);
        const computed = win.getComputedStyle(probe);
        for (const side of SIDES) {
          insets[side] = Number.parseFloat(computed.getPropertyValue(`padding-${side}`)) || 0;
        }
        probe.remove();
      } catch (error) {
        console.error('[platform] 안전 영역 확인 실패', error);
      }
      return insets;
    },

    // 웹 스플래시는 BootGate가 그린다(LC 3장).
    hideSplash: async () => {},
  };
}
