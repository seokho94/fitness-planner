// C-2 부위별 세트 수 가로 막대 차트 (T7 7.1~7.5절). 막대는 부위 색(S2 3.5절), 부위 이름은 축 라벨로 함께 붙인다
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts';
import { usePrefersReducedMotion } from '@/ui/theme/usePrefersReducedMotion';
import { ChartEmptyState, ChartFrame, ChartTooltipBox } from './ChartFrame';
import { MUSCLE_LABELS, formatInteger, formatMuscleSets } from './format';
import { AXIS_TICK, CHART_COLORS, CHART_MARGIN, MUSCLE_COLORS } from './palette';
import { buildChartSummary, findPeak } from './summary';
import type { MuscleDatum } from './types';

/** 부위 1개당 높이 (T7 7.2절) */
const ROW_HEIGHT = 32;
/** 축 글자 12px 기준 한 글자 폭과 여백. 이름이 긴 부위도 잘리지 않게 Y축 폭을 이름 길이에 맞춘다 */
const LABEL_CHAR_WIDTH = 13;
const LABEL_PADDING = 16;

type MusclePoint = MuscleDatum & { label: string };

export type MuscleSetsChartProps = {
  /** 요약 첫머리 차트 이름. 예: `부위별 세트 수` */
  title: string;
  data: readonly MuscleDatum[];
  /** 예: `이번 주` */
  periodLabel?: string;
  emptyState?: ReactNode;
  /** 고정 너비(테스트용). 높이는 부위 수로 정한다 */
  width?: number;
};

export function MuscleSetsChart({
  title,
  data,
  periodLabel,
  emptyState,
  width,
}: MuscleSetsChartProps) {
  const reducedMotion = usePrefersReducedMotion();

  if (data.length === 0 || data.every((d) => d.sets === 0)) {
    return <>{emptyState ?? <ChartEmptyState />}</>;
  }

  const points: MusclePoint[] = data.map((d) => ({ ...d, label: MUSCLE_LABELS[d.muscle] }));
  const peak = findPeak(points, (p) => p.sets)!;
  const ariaLabel = buildChartSummary({
    title,
    periodLabel,
    extent: `${points.length}개 부위`,
    peak: `최다 ${peak.label} ${formatMuscleSets(peak)}`,
  });
  const height = points.length * ROW_HEIGHT;
  const labelWidth = Math.max(...points.map((p) => p.label.length)) * LABEL_CHAR_WIDTH + LABEL_PADDING;

  return (
    <ChartFrame
      ariaLabel={ariaLabel}
      height={height}
      size={width === undefined ? undefined : { width, height }}
    >
      <BarChart data={points} layout="vertical" margin={CHART_MARGIN}>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
        <XAxis
          type="number"
          allowDecimals={false}
          domain={[0, 'auto']}
          tickFormatter={(v: number) => formatInteger(v)}
          tickLine={false}
          tick={AXIS_TICK}
          stroke={CHART_COLORS.grid}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={labelWidth}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip
          cursor={{ fill: CHART_COLORS.cursor }}
          isAnimationActive={!reducedMotion}
          content={({ active, payload }) => {
            const point = active ? (payload?.[0]?.payload as MusclePoint | undefined) : undefined;
            if (!point) return null;
            return <ChartTooltipBox title={point.label} lines={[formatMuscleSets(point)]} />;
          }}
        />
        <Bar dataKey="sets" isAnimationActive={!reducedMotion}>
          {points.map((p) => (
            <Cell key={p.muscle} fill={MUSCLE_COLORS[p.muscle]} data-muscle={p.muscle} />
          ))}
        </Bar>
      </BarChart>
    </ChartFrame>
  );
}
