// S-14 체성분 추이 선 차트 (T8 5.1.2절, S2 8.2절). 체중·골격근량·체지방량·체지방률 계열
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import {
  bodyYDomain,
  seriesValues,
  type BodyPeriod,
  type BodySeries,
  type BodyTrendPoint,
} from '@/domain/bodyTrend';
import { usePrefersReducedMotion } from '@/ui/theme/usePrefersReducedMotion';
import { BODY_SERIES, bodyTimeAxis, bodyTooltipLines } from './bodySeries';
import { ChartFrame, ChartTooltipBox, type ChartSize } from './ChartFrame';
import { formatMonthDayWeekday } from './format';
import { ACTIVE_DOT_RADIUS, AXIS_TICK, CHART_COLORS, CHART_MARGIN, DOT_RADIUS } from './palette';

export interface BodyTrendChartProps {
  /** `role="img"` 요약 문구 */
  ariaLabel: string;
  period: BodyPeriod;
  /** 기간 안 점, `measuredOn` 오름차순 */
  points: readonly BodyTrendPoint[];
  /** 그릴 계열(범례 순서) */
  series: readonly BodySeries[];
  /** 범례로 숨긴 계열 */
  hidden?: ReadonlySet<BodySeries>;
  /** 축 위 단위 */
  unit: string;
  size?: ChartSize;
}

/**
 * 측정일마다 점 하나. 빠진 항목은 그 계열에서만 점을 빼고 앞뒤 점을 잇는다(`connectNulls`).
 * 값을 보간하거나 0으로 채우지 않는다. 계열에 점이 0개면 그리지 않는다.
 */
export function BodyTrendChart({
  ariaLabel,
  period,
  points,
  series,
  hidden,
  unit,
  size,
}: BodyTrendChartProps) {
  const reducedMotion = usePrefersReducedMotion();
  const visible = series.filter((s) => !hidden?.has(s) && seriesValues(points, s).length > 0);
  const axis = bodyTimeAxis(period);
  const yDomain = bodyYDomain(points, visible.length > 0 ? visible : series) ?? [0, 1];

  return (
    <ChartFrame ariaLabel={ariaLabel} unit={unit} size={size}>
      <LineChart data={[...points]} margin={CHART_MARGIN}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={axis.domain}
          ticks={axis.ticks}
          tickFormatter={axis.format}
          allowDataOverflow
          tickLine={false}
          tick={AXIS_TICK}
          stroke={CHART_COLORS.grid}
        />
        <YAxis
          width={40}
          domain={yDomain}
          allowDecimals={false}
          tickCount={4}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip
          cursor={{ stroke: CHART_COLORS.axis }}
          isAnimationActive={!reducedMotion}
          content={({ active, payload }) => {
            const point = active
              ? (payload?.[0]?.payload as BodyTrendPoint | undefined)
              : undefined;
            if (!point) return null;
            return (
              <ChartTooltipBox
                title={formatMonthDayWeekday(point.t)}
                lines={bodyTooltipLines(point)}
              />
            );
          }}
        />
        {visible.map((key) => {
          const spec = BODY_SERIES[key];
          return (
            <Line
              key={key}
              dataKey={key}
              name={spec.label}
              type="linear"
              connectNulls
              stroke={spec.color}
              strokeWidth={spec.strokeWidth}
              strokeDasharray={spec.strokeDasharray}
              // 실제 측정점마다 마커를 찍어 이어진 구간과 구분한다 (T8 5.1.2절)
              dot={{
                symbol: spec.symbol,
                r: DOT_RADIUS,
                fill: spec.color,
                strokeWidth: 0,
                strokeDasharray: '',
              }}
              activeDot={{
                symbol: spec.symbol,
                r: ACTIVE_DOT_RADIUS,
                fill: spec.color,
                stroke: CHART_COLORS.dotOutline,
                strokeWidth: 2,
              }}
              isAnimationActive={!reducedMotion}
            />
          );
        })}
      </LineChart>
    </ChartFrame>
  );
}
