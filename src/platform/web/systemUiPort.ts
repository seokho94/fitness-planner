import type { SafeAreaInsets, SystemUiPort } from '../types';
import { setStatusBarStyle } from './systemUi';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

/**
 * 웹 SystemUiPort(PI 4.9절). 상태 바는 systemUi.ts의 setStatusBarStyle()로 theme-color만 바꾼다
 * (아이콘 색은 바꿀 수 없음). 안전 영역은 env(safe-area-inset-*)를 숨은 요소의 계산된 스타일로 읽는다.
 */
export function createWebSystemUi(win: Window = window): SystemUiPort {
  const doc = win.document;

  return {
    async setStatusBarStyle(style) {
      try {
        // index.html에 기본 meta가 없는 환경(테스트 등)에서도 동작하도록 없으면 만든다.
        if (!doc.head.querySelector('meta[name="theme-color"]')) {
          const meta = doc.createElement('meta');
          meta.name = 'theme-color';
          doc.head.appendChild(meta);
        }
        await setStatusBarStyle(style, doc);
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
