// S-14 체성분 추이 차트 (T8 5.1.2절, 6.3절, S2 8.2절)
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveBodyPeriod, toBodyTrendPoints, type BodySeries } from '@/domain/bodyTrend';
import type { BodyMeasurement } from '@/domain/types';
import { bodyTimeAxis, bodyTooltipLines } from './bodySeries';
import { BodyTrendChart } from './BodyTrendChart';

const SIZE = { width: 360, height: 200 };
const TODAY = '2026-10-01';

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => true,
    })),
  });
});
afterEach(() => {
  Reflect.deleteProperty(window, 'matchMedia');
});

let seq = 0;
function m(
  measuredOn: string,
  weightKg: number,
  bodyFatPercent: number | null = null,
  skeletalMuscleKg: number | null = null,
): BodyMeasurement {
  seq += 1;
  return {
    id: `01999a3c-4444-7000-8000-${String(seq).padStart(12, '0')}`,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    deletedAt: null,
    measuredOn,
    weightKg,
    bodyFatPercent,
    skeletalMuscleKg,
    note: '',
  };
}

function draw(rows: BodyMeasurement[], series: BodySeries[], range: '1m' | '3m' = '1m') {
  const period = resolveBodyPeriod(range, TODAY, null);
  const points = toBodyTrendPoints(rows, period);
  return render(
    <BodyTrendChart
      ariaLabel="체성분"
      period={period}
      points={points}
      series={series}
      unit="kg"
      size={SIZE}
    />,
  );
}

/** 계열 이름(`name`)으로 선 경로를 찾는다 */
function curveOf(container: HTMLElement, name: string): Element {
  const found = container.querySelector(`.recharts-line-curve[name="${name}"]`);
  if (!found) throw new Error(`계열 없음: ${name}`);
  return found;
}

/** 그 계열의 측정점 마커 */
const dotsOf = (container: HTMLElement, name: string) =>
  container.querySelectorAll(`.recharts-line-dots .recharts-line-dot[name="${name}"]`);

/** 선 경로의 꼭짓점 수 (`M`·`L` 명령) */
const vertexCount = (container: HTMLElement, name: string) =>
  (curveOf(container, name).getAttribute('d')?.match(/[ML]/g) ?? []).length;

describe('골격근/지방 3계열 (S2 8.2절)', () => {
  it('선 3개를 체성분 팔레트 색과 선 모양으로 그린다', () => {
    const { container } = draw(
      [m('2026-09-01', 72.0, 20.0, 32.0), m('2026-09-15', 71.0, 19.0, 32.5)],
      ['weight', 'muscle', 'fatMass'],
    );
    const curves = container.querySelectorAll('.recharts-line-curve');
    expect(curves).toHaveLength(3);
    const weight = curveOf(container, '체중');
    const muscle = curveOf(container, '골격근량');
    const fat = curveOf(container, '체지방량');
    expect(weight).toHaveAttribute('stroke', 'var(--chart-weight)');
    expect(weight).toHaveAttribute('stroke-width', '2');
    expect(muscle).toHaveAttribute('stroke', 'var(--chart-muscle)');
    expect(muscle).toHaveAttribute('stroke-width', '3');
    expect(fat).toHaveAttribute('stroke', 'var(--chart-fat)');
    expect(fat).toHaveAttribute('stroke-dasharray', '6 4');
  });

  it('AC-BM-03-3 빠진 항목은 그 계열에서만 빠지고 앞뒤 점을 바로 잇는다', () => {
    const { container } = draw(
      [m('2026-09-01', 72.0, 20.0, 32.0), m('2026-09-08', 71.5), m('2026-09-15', 71.0, 19.0, 32.5)],
      ['weight', 'muscle', 'fatMass'],
    );
    expect(dotsOf(container, '체중')).toHaveLength(3);
    expect(vertexCount(container, '체중')).toBe(3);
    expect(dotsOf(container, '골격근량')).toHaveLength(2);
    expect(vertexCount(container, '골격근량')).toBe(2);
    expect(dotsOf(container, '체지방량')).toHaveLength(2);
    expect(vertexCount(container, '체지방량')).toBe(2);
  });

  it('체지방률이 없는 날은 체지방량 계열에서 빠지고 체중 계열에는 보인다', () => {
    const { container } = draw(
      [m('2026-09-01', 72.0, 20.0), m('2026-09-10', 71.8), m('2026-09-20', 71.2, 19.5)],
      ['weight', 'muscle', 'fatMass'],
    );
    expect(dotsOf(container, '체중')).toHaveLength(3);
    expect(dotsOf(container, '체지방량')).toHaveLength(2);
    expect(vertexCount(container, '체지방량')).toBe(2);
    // 골격근량 값이 하나도 없으면 그 계열은 그리지 않는다
    expect(container.querySelectorAll('.recharts-line-curve')).toHaveLength(2);
  });

  it('AC-BM-03-3 툴팁 값은 없는 항목을 –로 보인다', () => {
    const period = resolveBodyPeriod('1m', TODAY, null);
    const [point] = toBodyTrendPoints([m('2026-09-08', 71.5)], period);
    expect(bodyTooltipLines(point).join(', ')).toBe(
      '체중 71.5 kg, 체지방률 –, 골격근량 –, 체지방량 –',
    );
  });

  it('범례로 숨긴 계열은 그리지 않는다', () => {
    const period = resolveBodyPeriod('1m', TODAY, null);
    const points = toBodyTrendPoints(
      [m('2026-09-01', 72.0, 20.0, 32.0), m('2026-09-15', 71.0, 19.0, 32.5)],
      period,
    );
    const { container } = render(
      <BodyTrendChart
        ariaLabel="체성분"
        period={period}
        points={points}
        series={['weight', 'muscle', 'fatMass']}
        hidden={new Set<BodySeries>(['muscle'])}
        unit="kg"
        size={SIZE}
      />,
    );
    expect(container.querySelectorAll('.recharts-line-curve')).toHaveLength(2);
  });
});

describe('측정하지 않은 날 (AC-BM-03-2)', () => {
  it('측정한 두 날짜에만 점을 찍고 둘을 직선으로 잇는다', () => {
    const { container } = draw([m('2026-09-01', 74.0), m('2026-09-15', 73.0)], ['weight']);
    expect(dotsOf(container, '체중')).toHaveLength(2);
    expect(vertexCount(container, '체중')).toBe(2);
    expect(curveOf(container, '체중')).toHaveAttribute('stroke', 'var(--chart-weight)');
  });

  it('체지방률 보기는 체지방 색 한 계열이다', () => {
    const { container } = draw(
      [m('2026-09-01', 74.0, 20.1), m('2026-09-15', 73.0, 19.8)],
      ['fatPct'],
    );
    const curves = container.querySelectorAll('.recharts-line-curve');
    expect(curves).toHaveLength(1);
    expect(curves[0]).toHaveAttribute('stroke', 'var(--chart-fat)');
  });
});

describe('X축 (T8 5.1.2절)', () => {
  it('3개월은 [7/1, 10/1] 고정 범위에 월 단위 눈금', () => {
    const axis = bodyTimeAxis(resolveBodyPeriod('3m', TODAY, null));
    expect(axis.domain).toEqual([new Date(2026, 6, 1).getTime(), new Date(2026, 9, 1).getTime()]);
    expect(axis.ticks.map(axis.format)).toEqual(['7/1', '8/1', '9/1', '10/1']);
  });

  it('1개월은 주 단위 눈금', () => {
    const axis = bodyTimeAxis(resolveBodyPeriod('1m', TODAY, null));
    expect(axis.ticks.map(axis.format)).toEqual(['9/1', '9/8', '9/15', '9/22', '9/29']);
  });

  it('1년은 3개월 단위 yy/M 눈금', () => {
    const axis = bodyTimeAxis(resolveBodyPeriod('1y', TODAY, null));
    expect(axis.ticks.map(axis.format)).toEqual(['25/10', '26/1', '26/4', '26/7', '26/10']);
  });

  it('전체는 첫 기록일에서 시작한다', () => {
    const axis = bodyTimeAxis(resolveBodyPeriod('all', TODAY, '2026-06-30'));
    expect(axis.domain[0]).toBe(new Date(2026, 5, 30).getTime());
    expect(axis.format(axis.ticks[0])).toBe('6/30');
  });
});
