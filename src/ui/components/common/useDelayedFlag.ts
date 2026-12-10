import { useLayoutEffect, useRef, useState } from 'react';

/** 로딩 상태 기준 (IA 5.8절). 모든 화면이 같은 값을 쓴다. */
export const LOADING_DELAY_MS = 200;
export const LOADING_MIN_VISIBLE_MS = 300;

/**
 * 짧은 로딩은 보여 주지 않고 길어질 때만 표시해 깜빡임을 막는다 (IA 5.8절).
 * active가 delayMs 넘게 이어지면 true가 되고, 한 번 true가 되면 최소 minVisibleMs 동안 유지한다.
 * 스켈레톤·버튼 안 스피너 표시 여부에 쓴다.
 */
export function useDelayedFlag(
  active: boolean,
  delayMs: number = LOADING_DELAY_MS,
  minVisibleMs: number = LOADING_MIN_VISIBLE_MS,
): boolean {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  // 커밋과 같은 순간에 타이머 정리를 끝낸다. 일반 effect면 active가 false로 커밋된 뒤 정리 전에
  // 표시 타이머가 먼저 실행되어, 방금 그린 내용을 스켈레톤이 300ms 동안 덮을 수 있다.
  useLayoutEffect(() => {
    if (active === visible) return;
    if (active) {
      const timer = setTimeout(() => {
        shownAt.current = Date.now();
        setVisible(true);
      }, delayMs);
      return () => clearTimeout(timer);
    }
    const remaining = Math.max(0, minVisibleMs - (Date.now() - shownAt.current));
    const timer = setTimeout(() => setVisible(false), remaining);
    return () => clearTimeout(timer);
  }, [active, visible, delayMs, minVisibleMs]);

  return visible;
}
