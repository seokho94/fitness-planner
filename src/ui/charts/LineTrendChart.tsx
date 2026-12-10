// C-3 추정 1RM·최고 횟수·최장 시간 선 차트 (T7 7.1~7.5절)
import type { ReactNode } from 'react';
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { usePrefersReducedMotion } from '@/ui/theme/usePrefersReducedMotion';
import { ChartEmptyState, ChartFrame, ChartTooltipBox, type ChartSize } from './ChartFrame';
import {
  formatDecimal,
  formatInteger,
  formatMonthDay,
  formatMonthDayWeekday,
  formatTickMonthDay,
} from './format';
import { METRICS, oneRmDomain, timeDomain, type ChartMetric } from './metrics';
import { ACTIVE_DOT_RADIUS, AXIS_TICK, CHART_COLORS, CHART_MARGIN, DOT_RADIUS } from './palette';
import { buildChartSummary, findPeak, formatExtent } from './summary';
import type { SessionDatum } from './types';

/** 점이 이보다 많으면 평소 점은 숨기고 활성 점만 보인다 (T7 7.5절) */
const MAX_VISIBLE_DOTS = 30;

export const SINGLE_POINT_NOTE = '기록이 2회 이상 쌓이면 추이를 볼 수 있어요';

export type LineTrendChartProps = {
  /** 요약 첫머리 차트 이름. 예: `벤치프레스 추정 1RM` */
  title: string;
  metric: Extract<ChartMetric, 'oneRm' | 'maxReps' | 'maxDuration'>;
  /** 값이 있는 세션만 넣는다. 0이나 null로 채우지 않는다 */
  data: readonly SessionDatum[];
  periodLabel?: string;
  emptyState?: ReactNode;
  size?: ChartSize;
};

export function LineTrendChart({
  title,
  metric,
  data,
  periodLabel,
  emptyState,
  size,
}: LineTrendChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const spec = METRICS[metric];

  if (data.length === 0) {
    return <>{emptyState ?? <ChartEmptyState />}</>;
  }

  const points = [...data].sort((a, b) => a.t - b.t);
  const peak = findPeak(points, (p) => p.value)!;
  const ariaLabel = buildChartSummary({
    title,
    periodLabel,
    extent: formatExtent(points[0].t, points[points.length - 1].t, `세션 ${points.length}회`),
    peak: `최고 ${formatMonthDay(peak.t)} ${spec.formatValue(peak.value)}`,
  });
  const single = points.length === 1;
  const showDots = points.length <= MAX_VISIBLE_DOTS;

  return (
    <ChartFrame
      ariaLabel={ariaLabel}
      unit={spec.unit}
      size={size}
      note={single ? SINGLE_POINT_NOTE : undefined}
    >
      <LineChart data={points} margin={CHART_MARGIN}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={timeDomain(points.map((p) => p.t))}
          tickFormatter={(t: number) => formatTickMonthDay(t)}
          minTickGap={24}
          tickLine={false}
          tick={AXIS_TICK}
          stroke={CHART_COLORS.grid}
        />
        <YAxis
          width={44}
          tickCount={4}
          allowDecimals={spec.allowDecimals}
          domain={metric === 'oneRm' ? oneRmDomain(points.map((p) => p.value)) : [0, 'auto']}
          tickFormatter={(v: number) => spec.formatTick(v)}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip
          cursor={{ stroke: CHART_COLORS.axis }}
          isAnimationActive={!reducedMotion}
          content={({ active, payload }) => {
            const point = active ? (payload?.[0]?.payload as SessionDatum | undefined) : undefined;
            if (!point) return null;
            const lines = [`${spec.tooltipLabel} ${spec.formatValue(point.value)}`];
            if (point.basis) {
              lines.push(
                `${formatDecimal(point.basis.weight)} kg × ${formatInteger(point.basis.reps)}회`,
              );
            }
            return <ChartTooltipBox title={formatMonthDayWeekday(point.t)} lines={lines} />;
          }}
        />
        <Line
          dataKey="value"
          type="linear"
          stroke={CHART_COLORS.series1}
          strokeWidth={2}
          dot={showDots ? { r: DOT_RADIUS, fill: CHART_COLORS.series1, strokeWidth: 0 } : false}
          activeDot={{
            r: ACTIVE_DOT_RADIUS,
            fill: CHART_COLORS.series1,
            stroke: CHART_COLORS.dotOutline,
            strokeWidth: 2,
          }}
          isAnimationActive={!reducedMotion}
        />
      </LineChart>
    </ChartFrame>
  );
}
