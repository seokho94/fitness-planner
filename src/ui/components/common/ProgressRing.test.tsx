import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProgressRing } from './ProgressRing';

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('ProgressRing', () => {
  it('비율만큼 선을 채우고 범위 밖 값은 잘라 쓴다', () => {
    const { container, rerender } = render(
      <ProgressRing ratio={0.25} size={100} strokeWidth={10} />,
    );
    const indicator = () =>
      container.querySelector<SVGCircleElement>('[data-progress-ring-indicator]')!;
    const length = 2 * Math.PI * 45;
    expect(Number(indicator().getAttribute('stroke-dashoffset'))).toBeCloseTo(length * 0.75);
    rerender(<ProgressRing ratio={3} size={100} strokeWidth={10} />);
    expect(Number(indicator().getAttribute('stroke-dashoffset'))).toBeCloseTo(0);
  });

  it('움직임 줄이기에서는 전환 클래스를 붙이지 않는다', () => {
    mockReducedMotion(true);
    const { container } = render(<ProgressRing ratio={0.5} />);
    const cls = container.querySelector('[data-progress-ring-indicator]')!.getAttribute('class');
    expect(cls).not.toContain('transition');
  });

  it('기본 환경에서는 전환 클래스를 붙인다', () => {
    mockReducedMotion(false);
    const { container } = render(<ProgressRing ratio={0.5} />);
    const cls = container.querySelector('[data-progress-ring-indicator]')!.getAttribute('class');
    expect(cls).toContain('transition-[stroke-dashoffset]');
  });
});
