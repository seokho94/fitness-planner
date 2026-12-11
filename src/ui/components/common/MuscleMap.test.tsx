import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MUSCLES } from '@/domain/muscles';
import { MuscleMap } from './MuscleMap';

const el = (container: HTMLElement, id: string) =>
  container.querySelector(`svg[data-view] [data-muscle="${id}"]`);
const roles = (container: HTMLElement, role: string) =>
  [...container.querySelectorAll(`[data-role="${role}"]`)].map((n) => n.getAttribute('data-muscle'));

describe('MuscleMap', () => {
  it('분류 체계의 모든 세부 근육 ID에 해당하는 SVG 요소가 있다', () => {
    const { container } = render(<MuscleMap primary={[]} />);
    for (const m of MUSCLES) {
      expect(el(container, m.id), m.id).not.toBeNull();
    }
  });

  it('primary와 secondary는 다른 data-role로 렌더링되고, 나머지는 none이다', () => {
    const { container } = render(<MuscleMap primary={['LATS']} secondary={['BICEPS_BRACHII']} />);
    expect(el(container, 'LATS')).toHaveAttribute('data-role', 'primary');
    expect(el(container, 'BICEPS_BRACHII')).toHaveAttribute('data-role', 'secondary');
    expect(el(container, 'SOLEUS')).toHaveAttribute('data-role', 'none');
  });

  it('primary와 secondary에 모두 있으면 primary가 이긴다', () => {
    const { container } = render(<MuscleMap primary={['LATS']} secondary={['LATS']} />);
    expect(el(container, 'LATS')).toHaveAttribute('data-role', 'primary');
  });

  it('상위 그룹을 넘기면 소속 세부 근육이 모두 강조된다', () => {
    const { container } = render(<MuscleMap primary={['CHEST']} secondary={['TRICEPS']} />);
    const chest = MUSCLES.filter((m) => m.group === 'CHEST').map((m) => m.id);
    const triceps = MUSCLES.filter((m) => m.group === 'TRICEPS').map((m) => m.id);
    expect(new Set(roles(container, 'primary'))).toEqual(new Set(chest));
    expect(new Set(roles(container, 'secondary'))).toEqual(new Set(triceps));
  });

  it('범례, 근육 이름 목록, SVG의 aria-label을 렌더링한다', () => {
    render(<MuscleMap primary={['CHEST_UPPER']} secondary={['DELT_FRONT']} />);
    expect(screen.getByRole('list', { name: '범례' })).toBeInTheDocument();
    const primaryList = screen.getByRole('list', { name: '주동근 목록' });
    expect(primaryList).toHaveTextContent('대흉근 상부(쇄골부)');
    expect(screen.getByRole('list', { name: '보조근 목록' })).toHaveTextContent('삼각근 전면');
    const svgs = screen.getAllByRole('img');
    expect(svgs).toHaveLength(2);
    for (const svg of svgs) expect(svg.getAttribute('aria-label')).toMatch(/근육 지도/);
  });

  it('뒷면에만 해당 근육이 있으면 뒷면을 먼저 보여 주고, 탭으로 전환한다', () => {
    const { container } = render(<MuscleMap primary={['LATS']} />);
    const front = container.querySelector('svg[data-view="FRONT"]')!;
    const back = container.querySelector('svg[data-view="BACK"]')!;
    expect(back).toHaveClass('block');
    expect(front).toHaveClass('hidden');
    expect(screen.getByRole('tab', { name: '뒷면' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: '앞면' }));
    expect(front).toHaveClass('block');
    expect(back).toHaveClass('hidden');
  });

  it('앞면 근육이 있으면 앞면을 먼저 보여 준다', () => {
    render(<MuscleMap primary={['CHEST_MID']} />);
    expect(screen.getByRole('tab', { name: '앞면' })).toHaveAttribute('aria-selected', 'true');
  });
});
