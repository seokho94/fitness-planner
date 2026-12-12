// 공통 차트 래퍼 (T7 7장, S2 8장) 인수 조건 검증
import { render, screen } from '@testing-library/react';
import { addDays } from 'date-fns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseLocalDate, toLocalDate } from '@/domain/date';
import type { MuscleGroup } from '@/domain/enums';
import css from '@/styles/globals.css?raw';
import { BarTrendChart } from './BarTrendChart';
import { LineTrendChart, SINGLE_POINT_NOTE } from './LineTrendChart';
import { MuscleSetsChart } from './MuscleSetsChart';
import { CHART_COLORS, MUSCLE_COLORS } from './palette';
import type { BucketDatum, SessionDatum } from './types';

const SIZE = { width: 360, height: 200 };

/** 움직임 줄이기를 켠다. 애니메이션이 꺼져야 첫 렌더에서 선과 점이 바로 그려진다 */
function stubReducedMotion(reduce: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: reduce && query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => true,
    })),
  });
}

beforeEach(() => stubReducedMotion(true));
afterEach(() => {
  Reflect.deleteProperty(window, 'matchMedia');
});

/** 2026-07-13(월)부터 12주. 9월 28일 주가 최고 3,790 kg */
function weeklyBuckets(): BucketDatum[] {
  return Array.from({ length: 12 }, (_, i) => {
    const start = addDays(parseLocalDate('2026-07-13'), i * 7);
    const key = toLocalDate(start);
    return {
      key,
      start: key,
      endInclusive: toLocalDate(addDays(start, 6)),
      value: key === '2026-09-28' ? 3790 : i * 100,
      sessionCount: 2,
    };
  });
}

const at = (month: number, day: number) => new Date(2026, month - 1, day, 7, 30).getTime();

describe('빈 데이터 (T7 7.5절)', () => {
  it('데이터가 없으면 차트 대신 빈 상태가 보인다', () => {
    const { container } = render(
      <BarTrendChart title="주간 볼륨" metric="volume" buckets={[]} unit="week" size={SIZE} />,
    );
    expect(screen.getByText('이 기간에는 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('막대 값이 모두 0이면 빈 데이터와 같게 처리한다', () => {
    const zeros = weeklyBuckets().map((b) => ({ ...b, value: 0, sessionCount: 0 }));
    render(
      <BarTrendChart title="주간 볼륨" metric="volume" buckets={zeros} unit="week" size={SIZE} />,
    );
    expect(screen.getByText('이 기간에는 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('화면이 넘긴 빈 상태를 그대로 그린다', () => {
    render(
      <LineTrendChart
        title="추정 1RM"
        metric="oneRm"
        data={[]}
        emptyState={<p>아직 이 운동 기록이 없어요</p>}
        size={SIZE}
      />,
    );
    expect(screen.getByText('아직 이 운동 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('부위별 세트 수도 데이터가 없으면 빈 상태', () => {
    render(<MuscleSetsChart title="부위별 세트 수" data={[]} width={SIZE.width} />);
    expect(screen.getByText('이 기간에는 기록이 없어요')).toBeInTheDocument();
  });
});

describe('점 1개 (T7 7.5절)', () => {
  it('점이 1개인 데이터에서도 오류 없이 점 하나가 그려진다', () => {
    const data: SessionDatum[] = [{ sessionId: 's1', t: at(9, 30), value: 116.7 }];
    const { container } = render(
      <LineTrendChart title="추정 1RM" metric="oneRm" data={data} size={SIZE} />,
    );
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(container.querySelectorAll('.recharts-line-dots .recharts-dot')).toHaveLength(1);
    expect(screen.getByText(SINGLE_POINT_NOTE)).toBeInTheDocument();
  });

  it('막대 1개도 오류 없이 그린다', () => {
    const [one] = weeklyBuckets().slice(11);
    render(
      <BarTrendChart title="주간 볼륨" metric="volume" buckets={[one]} unit="week" size={SIZE} />,
    );
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      '주간 볼륨, 9월 28일부터 10월 4일까지 1주, 최고 9월 28일 주 3,790 kg',
    );
  });
});

describe('차트 팔레트 (S2 8장)', () => {
  /** globals.css에서 선택자 블록의 변수만 모은다 */
  function cssVars(selector: ':root' | '.dark'): Record<string, string> {
    const re = new RegExp(`(?:^|\\n)${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`, 'g');
    const vars: Record<string, string> = {};
    for (const block of css.matchAll(re)) {
      for (const d of block[1].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
    }
    return vars;
  }

  // S2 3.2절(chart-1~5)과 8.2절(체성분) 표의 값
  const palette: Array<[string, string, string]> = [
    ['chart-1', 'oklch(0.511 0.086 186.4)', 'oklch(0.785 0.133 181.9)'],
    ['chart-2', 'oklch(0.553 0.174 38.4)', 'oklch(0.758 0.159 55.9)'],
    ['chart-3', 'oklch(0.379 0.138 265.5)', 'oklch(0.87 0.062 274)'],
    ['chart-4', 'oklch(0.518 0.226 323.9)', 'oklch(0.748 0.207 322.2)'],
    ['chart-5', 'oklch(0.37 0.012 285.8)', 'oklch(0.712 0.013 286.1)'],
    ['chart-weight', 'oklch(0.37 0.012 285.8)', 'oklch(0.871 0.005 286.3)'],
    ['chart-muscle', 'oklch(0.488 0.217 264.4)', 'oklch(0.714 0.143 254.6)'],
    ['chart-fat', 'oklch(0.553 0.174 38.4)', 'oklch(0.758 0.159 55.9)'],
  ];

  it.each(palette)('--%s는 라이트 %s, 다크 %s', (name, light, dark) => {
    expect(cssVars(':root')[name]).toBe(light);
    expect(cssVars('.dark')[name]).toBe(dark);
  });

  it('차트 색은 모두 테마별로 정의된 CSS 변수를 가리킨다', () => {
    const light = cssVars(':root');
    const dark = cssVars('.dark');
    for (const value of Object.values(CHART_COLORS)) {
      const name = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
      expect(name, value).toBeDefined();
      expect(light[name!], value).toBeDefined();
      expect(dark[name!], value).toBeDefined();
    }
  });

  it('다크 모드에서 선은 --chart-1을 참조해 S2 다크 팔레트 값으로 바뀐다', () => {
    const data: SessionDatum[] = [
      { sessionId: 's1', t: at(9, 1), value: 100 },
      { sessionId: 's2', t: at(9, 30), value: 116.7 },
    ];
    const { container } = render(
      <div className="dark">
        <LineTrendChart title="추정 1RM" metric="oneRm" data={data} size={SIZE} />
      </div>,
    );
    const curve = container.querySelector('.recharts-line-curve');
    expect(curve).toHaveAttribute('stroke', 'var(--chart-1)');
    expect(cssVars('.dark')['chart-1']).toBe('oklch(0.785 0.133 181.9)');
  });

  // S2 3.5절 부위 색 표의 값
  const muscles: Array<[MuscleGroup, string, string, string]> = [
    ['CHEST', 'muscle-chest', 'oklch(0.505 0.19 27.5)', 'oklch(0.711 0.166 22.2)'],
    ['BACK', 'muscle-back', 'oklch(0.488 0.217 264.4)', 'oklch(0.714 0.143 254.6)'],
    ['SHOULDERS', 'muscle-shoulders', 'oklch(0.553 0.174 38.4)', 'oklch(0.758 0.159 55.9)'],
    ['BICEPS', 'muscle-biceps', 'oklch(0.491 0.241 292.6)', 'oklch(0.709 0.159 293.5)'],
    ['TRICEPS', 'muscle-triceps', 'oklch(0.518 0.226 323.9)', 'oklch(0.748 0.207 322.2)'],
    ['FOREARMS', 'muscle-forearms', 'oklch(0.525 0.199 4)', 'oklch(0.725 0.175 349.8)'],
    ['ABS', 'muscle-abs', 'oklch(0.554 0.121 66.4)', 'oklch(0.861 0.173 91.9)'],
    ['QUADRICEPS', 'muscle-quadriceps', 'oklch(0.527 0.137 150.1)', 'oklch(0.8 0.182 151.7)'],
    ['HAMSTRINGS', 'muscle-hamstrings', 'oklch(0.511 0.086 186.4)', 'oklch(0.785 0.133 181.9)'],
    ['GLUTES', 'muscle-glutes', 'oklch(0.532 0.141 131.6)', 'oklch(0.849 0.207 128.8)'],
    ['CALVES', 'muscle-calves', 'oklch(0.52 0.094 223.1)', 'oklch(0.797 0.134 211.5)'],
    ['FULL_BODY', 'muscle-full-body', 'oklch(0.446 0.037 257.3)', 'oklch(0.711 0.035 256.8)'],
    ['CARDIO', 'muscle-cardio', 'oklch(0.473 0.125 46.2)', 'oklch(0.666 0.157 58.3)'],
  ];

  it.each(muscles)('%s 막대 색은 --%s (라이트 %s, 다크 %s)', (muscle, name, light, dark) => {
    expect(MUSCLE_COLORS[muscle]).toBe(`var(--${name})`);
    expect(cssVars(':root')[name]).toBe(light);
    expect(cssVars('.dark')[name]).toBe(dark);
  });

  it('부위별 세트 수 막대는 막대마다 그 부위 색 토큰으로 칠한다', () => {
    const { container } = render(
      <MuscleSetsChart
        title="부위별 세트 수"
        data={[
          { muscle: 'CHEST', sets: 3, reps: 33 },
          { muscle: 'QUADRICEPS', sets: 3, reps: 22 },
          { muscle: 'BACK', sets: 2, reps: 18 },
          { muscle: 'ABS', sets: 2, reps: null },
        ]}
        width={SIZE.width}
      />,
    );
    const fills = [...container.querySelectorAll('.recharts-bar-rectangle path')].map((p) =>
      p.getAttribute('fill'),
    );
    expect(fills).toEqual([
      'var(--muscle-chest)',
      'var(--muscle-quadriceps)',
      'var(--muscle-back)',
      'var(--muscle-abs)',
    ]);
  });
});

describe('접근성 요약 (T7 7.2절)', () => {
  it('막대 차트 aria-label에 기간과 지표 요약이 들어 있다', () => {
    render(
      <BarTrendChart
        title="주간 볼륨"
        metric="volume"
        buckets={weeklyBuckets()}
        unit="week"
        size={SIZE}
      />,
    );
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      '주간 볼륨, 7월 13일부터 10월 4일까지 12주, 최고 9월 28일 주 3,790 kg',
    );
  });

  it('선 차트 aria-label에 기간과 지표 요약이 들어 있다', () => {
    const data: SessionDatum[] = [
      { sessionId: 's2', t: at(9, 30), value: 116.7, basis: { weight: 100, reps: 5 } },
      { sessionId: 's1', t: at(9, 1), value: 100 },
    ];
    render(
      <LineTrendChart
        title="벤치프레스 추정 1RM"
        metric="oneRm"
        data={data}
        periodLabel="최근 4주"
        size={SIZE}
      />,
    );
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      '벤치프레스 추정 1RM, 최근 4주, 9월 1일부터 9월 30일까지 세션 2회, 최고 9월 30일 116.7 kg',
    );
  });

  it('부위별 세트 수 aria-label', () => {
    render(
      <MuscleSetsChart
        title="부위별 세트 수"
        periodLabel="이번 주"
        data={[
          { muscle: 'CHEST', sets: 3, reps: 33 },
          { muscle: 'BACK', sets: 2, reps: 18 },
          { muscle: 'ABS', sets: 2, reps: null },
          { muscle: 'QUADRICEPS', sets: 3, reps: 22 },
        ]}
        width={SIZE.width}
      />,
    );
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      '부위별 세트 수, 이번 주, 4개 부위, 최다 가슴 3세트 · 33회',
    );
  });

  it('차트 영역은 tabular-nums', () => {
    const { container } = render(
      <BarTrendChart
        title="주간 볼륨"
        metric="volume"
        buckets={weeklyBuckets()}
        unit="week"
        size={SIZE}
      />,
    );
    expect(container.querySelector('[data-slot="chart"]')).toHaveClass('tabular-nums');
  });
});
