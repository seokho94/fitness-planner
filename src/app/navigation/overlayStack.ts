import { useEffect, useRef } from 'react';

interface OverlayEntry {
  close: () => void;
}

/**
 * 열린 오버레이(다이얼로그 → 바텀시트 → 선택 모드 S-02)의 스택 (IA 2.4절).
 * ESC와 Android 뒤로는 AppLayout이 받아 가장 위 오버레이부터 닫는다.
 */
export interface OverlayStack {
  /** 오버레이를 맨 위에 올린다. 돌려준 함수로 내린다. */
  push(close: () => void): () => void;
  /** 가장 위 오버레이를 닫는다. 열린 것이 없으면 false */
  closeTop(): boolean;
  readonly size: number;
}

export function createOverlayStack(): OverlayStack {
  const entries: OverlayEntry[] = [];
  return {
    push(close) {
      const entry: OverlayEntry = { close };
      entries.push(entry);
      return () => {
        const index = entries.lastIndexOf(entry);
        if (index >= 0) entries.splice(index, 1);
      };
    },
    closeTop() {
      const top = entries.at(-1);
      if (!top) return false;
      top.close();
      return true;
    },
    get size() {
      return entries.length;
    },
  };
}

export const overlayStack = createOverlayStack();

/**
 * 열려 있는 동안 오버레이 스택에 올린다. 나중에 연 것이 위에 쌓인다.
 * Radix Dialog처럼 스스로 ESC를 처리하는 컴포넌트는 onEscapeKeyDown에서 preventDefault해 중복으로 닫히지 않게 한다.
 */
export function useOverlay(open: boolean, onClose: () => void, stack: OverlayStack = overlayStack) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    return stack.push(() => onCloseRef.current());
  }, [open, stack]);
}
