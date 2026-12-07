import { describe, expect, it, vi } from 'vitest';
import { createOverlayStack } from './overlayStack';

describe('오버레이 스택 (IA 2.4절)', () => {
  it('가장 위 오버레이부터 닫는다', () => {
    const stack = createOverlayStack();
    const closePicker = vi.fn();
    const closeDialog = vi.fn();
    const removePicker = stack.push(closePicker);
    const removeDialog = stack.push(closeDialog);

    expect(stack.closeTop()).toBe(true);
    expect(closeDialog).toHaveBeenCalledTimes(1);
    expect(closePicker).not.toHaveBeenCalled();

    // 닫힌 오버레이는 언마운트되며 스택에서 내려간다.
    removeDialog();
    expect(stack.closeTop()).toBe(true);
    expect(closePicker).toHaveBeenCalledTimes(1);

    removePicker();
    expect(stack.size).toBe(0);
    expect(stack.closeTop()).toBe(false);
  });

  it('중간 오버레이를 내려도 순서가 유지된다', () => {
    const stack = createOverlayStack();
    const first = vi.fn();
    const second = vi.fn();
    stack.push(first);
    const removeSecond = stack.push(second);
    const removeThird = stack.push(vi.fn());

    removeSecond();
    removeThird();
    stack.closeTop();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });
});
