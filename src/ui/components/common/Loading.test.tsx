import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BusyButton, LoadingRegion } from './Loading';
import { useDelayedFlag } from './useDelayedFlag';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('useDelayedFlag (IA 5.8절)', () => {
  it('200ms 안에 끝나면 한 번도 보이지 않는다', () => {
    const { result, rerender } = renderHook(({ active }) => useDelayedFlag(active), {
      initialProps: { active: true },
    });

    advance(199);
    expect(result.current).toBe(false);
    rerender({ active: false });
    advance(500);
    expect(result.current).toBe(false);
  });

  it('200ms가 지나면 보이고, 보이면 최소 300ms 유지한다', () => {
    const { result, rerender } = renderHook(({ active }) => useDelayedFlag(active), {
      initialProps: { active: true },
    });

    advance(200);
    expect(result.current).toBe(true);

    advance(50);
    rerender({ active: false });
    expect(result.current).toBe(true);
    advance(249);
    expect(result.current).toBe(true);
    advance(1);
    expect(result.current).toBe(false);
  });
});

describe('LoadingRegion', () => {
  const skeleton = <div data-testid="skeleton" />;

  it('0~200ms는 빈 영역, 그 뒤 스켈레톤, 결과가 오면 내용을 그린다', () => {
    const { container, rerender } = render(
      <LoadingRegion loading skeleton={skeleton}>
        <p>목록</p>
      </LoadingRegion>,
    );
    const region = container.firstElementChild as HTMLElement;

    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(region).toBeEmptyDOMElement();

    advance(200);
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    expect(screen.queryByText('목록')).not.toBeInTheDocument();

    rerender(
      <LoadingRegion loading={false} skeleton={skeleton}>
        <p>목록</p>
      </LoadingRegion>,
    );
    // 스켈레톤은 최소 300ms 유지
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    advance(300);
    expect(screen.getByText('목록')).toBeInTheDocument();
    expect(region).not.toHaveAttribute('aria-busy');
  });

  it('빠르게 끝나면 스켈레톤 없이 바로 내용을 그린다', () => {
    const { rerender } = render(
      <LoadingRegion loading skeleton={skeleton}>
        <p>목록</p>
      </LoadingRegion>,
    );

    advance(100);
    rerender(
      <LoadingRegion loading={false} skeleton={skeleton}>
        <p>목록</p>
      </LoadingRegion>,
    );

    expect(screen.getByText('목록')).toBeInTheDocument();
    expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
  });
});

describe('BusyButton', () => {
  it('busy가 되면 바로 비활성 + aria-busy, 스피너는 200ms 뒤에 보인다', () => {
    const { container } = render(<BusyButton busy>저장</BusyButton>);
    const button = screen.getByRole('button', { name: '저장' });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('.animate-spin')).toBeNull();

    advance(200);
    expect(container.querySelector('.animate-spin')).not.toBeNull();
  });
});
