import type { WakeLockPort } from '../types';

/**
 * Screen Wake Lock API(PI 4.5절). 탭이 숨겨지면 브라우저가 잠금을 풀므로,
 * keepAwake() 상태에서 다시 보이게 되면 다시 요청한다.
 * 언제 켜는가는 T6 7장·E-15 결정에 따른다(이 포트는 호출 시점을 정하지 않는다).
 */
export function createWebWakeLock(win: Window = window): WakeLockPort {
  const nav = win.navigator;
  const doc = win.document;
  let sentinel: WakeLockSentinel | null = null;
  let wanted = false;

  const isSupported = () => 'wakeLock' in nav && nav.wakeLock != null;

  const acquire = async () => {
    if (sentinel && !sentinel.released) return;
    try {
      sentinel = await nav.wakeLock.request('screen');
    } catch (error) {
      // 탭이 보이지 않을 때 등 요청이 거절될 수 있다.
      console.error('[platform] 화면 꺼짐 방지 요청 실패', error);
      sentinel = null;
    }
  };

  const onVisibilityChange = () => {
    if (wanted && doc.visibilityState === 'visible') void acquire();
  };

  return {
    isSupported,

    async keepAwake() {
      if (!isSupported() || wanted) return;
      wanted = true;
      doc.addEventListener('visibilitychange', onVisibilityChange);
      await acquire();
    },

    async allowSleep() {
      if (!wanted) return;
      wanted = false;
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      const current = sentinel;
      sentinel = null;
      try {
        if (current && !current.released) await current.release();
      } catch (error) {
        console.error('[platform] 화면 꺼짐 방지 해제 실패', error);
      }
    },
  };
}
