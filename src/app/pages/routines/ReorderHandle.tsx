import { GripVerticalIcon } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { cn } from '@/ui/lib/utils';

/** 터치는 이 시간 이상 눌러야 항목이 들린다(스크롤과 충돌 방지, T5 4.4절) */
export const TOUCH_LIFT_DELAY_MS = 250;
/** 들리기 전에 이만큼 움직이면 스크롤로 보고 끌기를 취소한다 */
const TOUCH_SLOP_PX = 8;
export const REORDER_HELP_ID = 'routine-reorder-help';

export interface ReorderHandleProps {
  /** 운동 이름. 접근성 이름에 쓴다 */
  name: string;
  index: number;
  count: number;
  /** 들려 있는지. 화면 표시용 */
  lifted: boolean;
  onLiftChange: (lifted: boolean) => void;
  /** 항목을 from → to로 옮긴다 */
  onMove: (from: number, to: number) => void;
  /** 놓거나 취소한 뒤 최종 위치를 알린다 */
  onDrop: (index: number) => void;
  /** 항목 요소(`[data-routine-item]`)를 담은 목록. 끌 때 놓일 위치를 계산한다 */
  listRef: RefObject<HTMLElement | null>;
}

interface PointerDrag {
  origin: number;
  startY: number;
  timer: ReturnType<typeof setTimeout> | null;
  dragging: boolean;
  /** window 리스너 해제 */
  detach: () => void;
}

/**
 * 순서 변경 핸들 `=` (T5 4.4절).
 * - 마우스: 끌어 놓는다. 터치: 250ms 길게 눌러 들고 끈다.
 * - 키보드: Space로 들기 → ↑/↓ 이동 → Space로 놓기, Esc로 취소.
 * 항목이 옮겨지면 DOM 노드가 다시 붙으면서 포커스·포인터 캡처가 풀리므로,
 * 끄는 동안은 window에서 포인터를 받고 키보드 이동 뒤에는 포커스를 되돌린다.
 */
export function ReorderHandle(props: ReorderHandleProps) {
  const { name, index, count, lifted } = props;
  const disabled = count < 2;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const latest = useRef(props);
  const drag = useRef<PointerDrag | null>(null);
  /** 키보드로 들었을 때 처음 위치(Esc 취소용) */
  const keyboardOrigin = useRef<number | null>(null);

  useLayoutEffect(() => {
    latest.current = props;
    // 키보드로 옮긴 뒤 노드가 다시 붙어 잃은 포커스를 되돌린다.
    if (keyboardOrigin.current !== null && document.activeElement !== buttonRef.current) {
      buttonRef.current?.focus();
    }
  });

  useEffect(
    () => () => {
      const state = drag.current;
      if (state?.timer) clearTimeout(state.timer);
      state?.detach();
    },
    [],
  );

  const dropKeyboard = (at: number) => {
    keyboardOrigin.current = null;
    latest.current.onLiftChange(false);
    latest.current.onDrop(at);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const origin = keyboardOrigin.current;
    if (event.key === ' ') {
      event.preventDefault();
      if (origin === null) {
        keyboardOrigin.current = index;
        props.onLiftChange(true);
      } else {
        dropKeyboard(index);
      }
    } else if (origin !== null && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const to = index + (event.key === 'ArrowUp' ? -1 : 1);
      if (to >= 0 && to < count) props.onMove(index, to);
    } else if (origin !== null && event.key === 'Escape') {
      // 화면 ESC 처리(오버레이 닫기)로 번지지 않게 막는다.
      event.preventDefault();
      event.stopPropagation();
      if (origin !== index) props.onMove(index, origin);
      dropKeyboard(origin);
    }
  };

  const onBlur = () => {
    if (keyboardOrigin.current === null) return;
    // 이동으로 잠깐 잃은 포커스는 레이아웃 효과가 되돌린다. 그 뒤에도 다른 곳에 있으면 놓는다.
    setTimeout(() => {
      if (keyboardOrigin.current !== null && document.activeElement !== buttonRef.current) {
        dropKeyboard(latest.current.index);
      }
    }, 0);
  };

  /** 포인터 위치보다 위에 있는 다른 항목 수 = 놓일 위치 */
  const targetIndex = (clientY: number): number => {
    const current = latest.current.index;
    const items =
      latest.current.listRef.current?.querySelectorAll<HTMLElement>('[data-routine-item]') ?? [];
    let target = 0;
    items.forEach((item, i) => {
      if (i === current) return;
      const rect = item.getBoundingClientRect();
      if (clientY > rect.top + rect.height / 2) target += 1;
    });
    return target;
  };

  const endDrag = (cancel: boolean) => {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    if (state.timer) clearTimeout(state.timer);
    state.detach();
    if (!state.dragging) return;
    const { index: at, onMove, onLiftChange, onDrop } = latest.current;
    if (cancel && state.origin !== at) onMove(at, state.origin);
    onLiftChange(false);
    onDrop(cancel ? state.origin : at);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    drag.current?.detach();
    const onWindowMove = (moveEvent: PointerEvent) => {
      const state = drag.current;
      if (!state) return;
      if (!state.dragging) {
        if (Math.abs(moveEvent.clientY - state.startY) > TOUCH_SLOP_PX) endDrag(true);
        return;
      }
      moveEvent.preventDefault();
      const to = targetIndex(moveEvent.clientY);
      const { index: at, onMove } = latest.current;
      if (to !== at) onMove(at, to);
    };
    const onWindowUp = () => endDrag(false);
    const onWindowCancel = () => endDrag(true);
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowCancel);

    const state: PointerDrag = {
      origin: index,
      startY: event.clientY,
      timer: null,
      dragging: false,
      detach: () => {
        window.removeEventListener('pointermove', onWindowMove);
        window.removeEventListener('pointerup', onWindowUp);
        window.removeEventListener('pointercancel', onWindowCancel);
      },
    };
    drag.current = state;
    const lift = () => {
      state.timer = null;
      state.dragging = true;
      latest.current.onLiftChange(true);
    };
    if (event.pointerType === 'touch') {
      state.timer = setTimeout(lift, TOUCH_LIFT_DELAY_MS);
    } else {
      event.preventDefault();
      lift();
    }
  };

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${name} 순서 변경`}
      aria-describedby={disabled ? undefined : REORDER_HELP_ID}
      aria-pressed={lifted}
      disabled={disabled}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onPointerDown={onPointerDown}
      onContextMenu={(event) => event.preventDefault()}
      className={cn(
        'flex touch-target shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground disabled:cursor-not-allowed disabled:opacity-40',
        lifted && 'cursor-grabbing text-primary',
      )}
    >
      <GripVerticalIcon aria-hidden="true" className="size-5" />
    </button>
  );
}

/** 핸들 사용법. 편집 화면에 한 번 둔다 */
export function ReorderHelp() {
  return (
    <p id={REORDER_HELP_ID} className="sr-only">
      Space로 들고 위아래 화살표로 옮긴 뒤 Space로 놓아요. Esc는 취소예요.
    </p>
  );
}
