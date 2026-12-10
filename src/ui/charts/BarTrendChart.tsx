// C-1 기간 볼륨, C-4 운동별 볼륨·총 횟수·총 시간 막대 차트 (T7 7.1~7.5절)
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { parseLocalDate } from '@/domain/date';
import { usePrefersReducedMotion } from '@/ui/theme/usePrefersReducedMotion';
import { ChartEmptyState, ChartFrame, ChartTooltipBox, type ChartSize } from './ChartFrame';
import {
  formatBucketPeriod,
  formatInteger,
  formatMonthDay,
  formatMonthDayWeekday,
  formatTickMonth,
  formatTickMonthDay,
  formatYearMonth,
} from './format';
import { METRICS, type ChartMetric } from './metrics';
import { AXIS_TICK, CHART_COLORS, CHART_MARGIN } from './palette';
import { buildChartSummary, findPeak, formatExtent } from './summary';
import type { BucketDatum, BucketUnit, SessionDatum } from './types';

type BarPoint = {
  key: string;
  tick: string;
  /** 툴팁 제목 */
  title: string;
  /** 요약의 최고값 위치 (`9월 28일 주`) */
  peakLabel: string;
  start: number;
  end: number;
  value: number;
  sessionCount?: number;
};

export type BarTrendSource =
  { buckets: readonly BucketDatum[]; unit: BucketUnit } | { sessions: readonly SessionDatum[] };

export type BarTrendChartProps = BarTrendSource & {
  /** 요약 첫머리 차트 이름. 예: `주간 볼륨` */
  title: string;
  metric: Extract<ChartMetric, 'volume' | 'totalReps' | 'totalDuration'>;
  periodLabel?: string;
  /** 데이터가 없거나 모두 0일 때 차트 대신 그린다 */
  emptyState?: ReactNode;
  size?: ChartSize;
};

function toBarPoints(source: BarTrendSource): BarPoint[] {
  if ('buckets' in source) {
    const { unit } = source;
    return source.buckets.map((b) => ({
      key: b.key,
      tick: unit === 'month' ? formatTickMonth(b.start) : formatTickMonthDay(b.start),
      title: formatBucketPeriod(b.start, b.endInclusive, unit),
      peakLabel: unit === 'month' ? formatYearMonth(b.start) : `${formatMonthDay(b.start)} 주`,
      start: parseLocalDate(b.start).getTime(),
      end: parseLocalDate(b.endInclusive).getTime(),
      value: b.value,
      sessionCount: b.sessionCount,
    }));
  }
  // 같은 날 세션 2개면 라벨이 같아도 둘 다 막대를 그린다 (T7 7.3절)
  return source.sessions.map((s) => ({
    key: s.sessionId,
    tick: formatTickMonthDay(s.t),
    title: formatMonthDayWeekday(s.t),
    peakLabel: formatMonthDay(s.t),
    start: s.t,
    end: s.t,
    value: s.value,
  }));
}

function countLabel(source: BarTrendSource, count: number): string {
  if ('buckets' in source) return source.unit === 'month' ? `${count}개월` : `${count}주`;
  return `세션 ${count}회`;
}

export function BarTrendChart(props: BarTrendChartProps) {
  const { title, metric, periodLabel, emptyState, size } = props;
  const reducedMotion = usePrefersReducedMotion();
  const spec = METRICS[metric];
  const points = toBarPoints(props);

  // 빈 배열이나 모두 0이면 빈 축 대신 빈 상태 (T7 7.5절)
  if (points.length === 0 || points.every((p) => p.value === 0)) {
    return <>{emptyState ?? <ChartEmptyState />}</>;
  }

  const peak = findPeak(points, (p) => p.value)!;
  const ariaLabel = buildChartSummary({
    title,
    periodLabel,
    extent: formatExtent(
      points[0].start,
      points[points.length - 1].end,
      countLabel(props, points.length),
    ),
    peak: `최고 ${peak.peakLabel} ${spec.formatValue(peak.value)}`,
  });
  const tickByKey = new Map(points.map((p) => [p.key, p.tick]));

  return (
    <ChartFrame ariaLabel={ariaLabel} unit={spec.unit} size={size}>
      <BarChart data={points} margin={CHART_MARGIN}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
        <XAxis
          dataKey="key"
          tickFormatter={(key: string) => tickByKey.get(key) ?? ''}
          interval="preserveStartEnd"
          minTickGap={16}
          tickLine={false}
          tick={AXIS_TICK}
          stroke={CHART_COLORS.grid}
        />
        <YAxis
          width={52}
          tickCount={4}
          allowDecimals={spec.allowDecimals}
          domain={[0, 'auto']}
          tickFormatter={(v: number) => spec.formatTick(v)}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip
          cursor={{ fill: CHART_COLORS.cursor }}
          isAnimationActive={!reducedMotion}
          content={({ active, payload }) => {
            const point = active ? (payload?.[0]?.payload as BarPoint | undefined) : undefined;
            if (!point) return null;
            const lines = [`${spec.tooltipLabel} ${spec.formatValue(point.value)}`];
            if (point.sessionCount !== undefined)
              lines.push(`세션 ${formatInteger(point.sessionCount)}회`);
            return <ChartTooltipBox title={point.title} lines={lines} />;
          }}
        />
        <Bar dataKey="value" fill={CHART_COLORS.series1} isAnimationActive={!reducedMotion} />
      </BarChart>
    </ChartFrame>
  );
}
