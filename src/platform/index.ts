import type { Platform } from './types';

export type * from './types';
export { PlatformProvider } from './PlatformProvider';
export { usePlatform } from './usePlatform';

/**
 * 1단계에는 Capacitor를 아직 넣지 않았으므로 Capacitor.isNativePlatform() 자리에 false를 쓴다.
 * 2단계에서 `@capacitor/core`의 Capacitor.isNativePlatform()으로 바꾼다(PI 2.3절).
 */
function isNativePlatform(): boolean {
  return false;
}

/**
 * 구현체를 고른다. 앱 시작 때(LC 2장 부트 전) 한 번만 부르고 결과를 PlatformProvider로 내려 준다.
 * 구현체는 동적 import로 나눠 다른 플랫폼 코드가 번들에 섞이지 않게 한다.
 */
export async function createPlatform(): Promise<Platform> {
  if (isNativePlatform()) {
    // 2단계: const { createCapacitorPlatform } = await import('./capacitor');
    throw new Error('Capacitor 구현은 2단계에서 추가한다.');
  }
  const { createWebPlatform } = await import('./web');
  return createWebPlatform();
}
