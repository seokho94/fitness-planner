import type { HapticsPort, ImpactStyle } from '../types';

/** impact 스타일을 진동 길이(ms)로 근사한다(PI 4.4절). */
const IMPACT_MS: Record<ImpactStyle, number> = { light: 10, medium: 20, heavy: 30 };

/** navigator.vibrate가 없으면(iOS Safari, PC 브라우저 등) 아무 일도 하지 않는다. */
export function createWebHaptics(nav: Navigator = navigator): HapticsPort {
  const vibrate = (ms: number) => {
    try {
      if (typeof nav.vibrate === 'function') nav.vibrate(ms);
    } catch (error) {
      console.error('[platform] 진동 실패', error);
    }
  };

  return {
    vibrate: async (durationMs) => vibrate(durationMs),
    impact: async (style) => vibrate(IMPACT_MS[style]),
  };
}
