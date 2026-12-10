import {
  ArrowDownIcon,
  ArrowUpIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { bodyFatMassKg } from '@/domain/calc';
import {
  BODY_RANGES,
  BODY_METRICS,
  SERIES_BY_METRIC,
  isBodyMetric,
  isBodyRange,
  isInBodyPeriod,
  parseBodyMetric,
  parseBodyRange,
  resolveBodyPeriod,
  seriesSummary,
  seriesValues,
  toBodyTrendPoints,
  type BodyMetric,
  type BodyPeriod,
  type BodyRange,
  type BodySeries,
  type BodyTrendPoint,
} from '@/domain/bodyTrend';
import {
  EMPTY_VALUE,
  formatBodyFatPercent,
  formatBodyKg,
  formatDate,
  formatDelta,
  formatMonthDay,
  formatRecentDate,
} from '@/domain/format';
import type { BodyMeasurement, LocalDate } from '@/domain/types';
import { useBodyMeasurementList } from '@/state/useBodyMeasurementList';
import { BODY_SERIES, BodyTrendChart, ChartEmptyState, type BodySeriesSpec } from '@/ui/charts';
import { EmptyState, FilterChipGroup, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/components/ui/dropdown-menu';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { useToday } from '../home/useToday';
import { BODY_METRIC_LABELS, BODY_RANGE_LABELS, BODY_TEXTS as T } from './bodyTexts';
import { useBodyMeasurementDelete } from './useBodyMeasurementDelete';

const RANGE_PARAM = 'range';
const METRIC_PARAM = 'metric';
const RANGE_OPTIONS = BODY_RANGES.map((value) => ({ value, label: BODY_RANGE_LABELS[value] }));

function searchString(params: URLSearchParams): string {
  const text = params.toString();
  return text ? `?${text}` : '';
}

/**
 * S-14 체성분 `/body?range=&metric=` (T8 5.1절, F-BM-03·04). 기간·지표는 URL에만 두어 새로고침·S-15 다녀오기에도 유지된다.
 * 기간 필터는 요약·그래프·목록에 모두 적용한다.
 */
export function BodyPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rangeParam = searchParams.get(RANGE_PARAM);
  const metricParam = searchParams.get(METRIC_PARAM);
  const range = parseBodyRange(rangeParam);
  const metric = parseBodyMetric(metricParam);
  const { result, retry } = useBodyMeasurementList();

  const replaceParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      next.set(key, value);
      void navigate({ search: searchString(next) }, { replace: true });
    },
    [searchParams, navigate],
  );

  // 알 수 없는 값은 기본값으로 replace한다(T8 5.1절).
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let changed = false;
    if (rangeParam !== null && !isBodyRange(rangeParam)) {
      next.set(RANGE_PARAM, range);
      changed = true;
    }
    if (metricParam !== null && !isBodyMetric(metricParam)) {
      next.set(METRIC_PARAM, metric);
      changed = true;
    }
    if (changed) void navigate({ search: searchString(next) }, { replace: true });
  }, [rangeParam, metricParam, range, metric, searchParams, navigate]);

  const addButton = (
    <Link
      to="/body/new"
      aria-label={T.add}
      className="flex touch-target items-center justify-center rounded-md"
    >
      <PlusIcon aria-hidden="true" className="size-6" />
    </Link>
  );

  let body: ReactNode = null;
  if (result.status === 'error') {
    body = <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />;
  } else if (result.status === 'ready' && result.measurements.length === 0) {
    body = (
      <EmptyState
        title={T.emptyTitle}
        description={T.emptyDescription}
        action={{ label: T.add, onClick: () => void navigate('/body/new') }}
      />
    );
  } else if (result.status === 'ready') {
    body = (
      <BodyContent
        measurements={result.measurements}
        range={range}
        metric={metric}
        onRangeChange={(value) => replaceParam(RANGE_PARAM, value)}
        onMetricChange={(value) => replaceParam(METRIC_PARAM, value)}
      />
    );
  }

  return (
    <section data-screen="S-14" className="flex min-h-[calc(100svh-3.5rem)] flex-col">
      <PageHeader title={T.screenTitle} actions={addButton} />
      <LoadingRegion
        loading={result.status === 'loading'}
        skeleton={<BodySkeleton />}
        className="flex-1 pb-4"
      >
        {body}
      </LoadingRegion>
    </section>
  );
}

interface BodyContentProps {
  measurements: readonly BodyMeasurement[];
  range: BodyRange;
  metric: BodyMetric;
  onRangeChange: (range: BodyRange) => void;
  onMetricChange: (metric: BodyMetric) => void;
}

function BodyContent({
  measurements,
  range,
  metric,
  onRangeChange,
  onMetricChange,
}: BodyContentProps) {
  const today = useToday();
  // 목록은 오름차순으로 오므로 첫 항목이 가장 이른 기록이다.
  const period = resolveBodyPeriod(range, today, measurements[0]?.measuredOn ?? null);
  const points = toBodyTrendPoints(measurements, period);
  const inPeriod = measurements.filter((m) => isInBodyPeriod(m.measuredOn, period)).reverse();

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 px-4 py-3">
        <FilterChipGroup
          type="single"
          label={T.rangeFilter}
          options={RANGE_OPTIONS}
          value={range}
          onChange={(value) => onRangeChange(value as BodyRange)}
        />
        <MetricTabs value={metric} onChange={onMetricChange} />
      </div>
      {inPeriod.length === 0 ? (
        <ChartEmptyState
          title={T.rangeEmpty}
          action={
            range !== 'all' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRangeChange('all')}
              >
                {T.showAllRange}
              </Button>
            )
          }
        />
      ) : (
        <>
          <TrendCard period={period} points={points} metric={metric} />
          <RecordList measurements={inPeriod} />
        </>
      )}
    </div>
  );
}

function MetricTabs({
  value,
  onChange,
}: {
  value: BodyMetric;
  onChange: (metric: BodyMetric) => void;
}) {
  return (
    <div role="tablist" aria-label={T.metricTabs} className="flex rounded-full bg-secondary p-1">
      {BODY_METRICS.map((m) => {
        const selected = m === value;
        return (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(m)}
            className={cn(
              'hit-area h-9 flex-1 rounded-full text-sm font-medium transition-colors',
              selected ? 'bg-card font-semibold text-foreground' : 'text-muted-foreground',
            )}
          >
            {BODY_METRIC_LABELS[m]}
          </button>
        );
      })}
    </div>
  );
}

/** 계열 값 형식. 체지방률만 `%` */
function formatSeries(series: BodySeries, value: number | null): string {
  return series === 'fatPct' ? formatBodyFatPercent(value) : formatBodyKg(value);
}

function formatChange(series: BodySeries, change: number | null): string {
  return formatDelta(change, series === 'fatPct' ? 'bodyFatPercent' : 'body');
}

/** 반올림한 증감 표시의 방향. `0.0`이면 `null` (IA 5.1절: 0이면 부호 없음) */
function changeDirection(text: string): 'up' | 'down' | null {
  if (text.startsWith('+')) return 'up';
  if (text.startsWith('-')) return 'down';
  return null;
}

interface TrendCardProps {
  period: BodyPeriod;
  points: readonly BodyTrendPoint[];
  metric: BodyMetric;
}

/** 요약 #4와 그래프 #5 (T8 5.1절, 5.1.2절) */
function TrendCard({ period, points, metric }: TrendCardProps) {
  const [hidden, setHidden] = useState<ReadonlySet<BodySeries>>(new Set());
  const series = SERIES_BY_METRIC[metric];
  const periodLabel = BODY_RANGE_LABELS[period.range];
  const hasValue = series.some((s) => seriesValues(points, s).length > 0);

  if (!hasValue) {
    return (
      <div className="mx-4 rounded-2xl bg-card px-4 py-4">
        <ChartEmptyState title={T.metricEmpty(BODY_METRIC_LABELS[metric])} />
      </div>
    );
  }

  const toggle = (key: BodySeries) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const isComposition = metric === 'composition';
  return (
    <div className="mx-4 flex flex-col gap-3 rounded-2xl bg-card px-4 py-4">
      {isComposition ? (
        <CompositionSummary points={points} />
      ) : (
        <SingleSummary series={series[0]} points={points} periodLabel={periodLabel} />
      )}
      <BodyTrendChart
        ariaLabel={chartLabel(metric, series, points, periodLabel)}
        period={period}
        points={points}
        series={series}
        hidden={hidden}
        unit={series[0] === 'fatPct' ? '%' : 'kg'}
      />
      {isComposition && (
        <SeriesLegend series={series} points={points} hidden={hidden} onToggle={toggle} />
      )}
    </div>
  );
}

/** 그래프 대체 텍스트. 예: "3개월 체중 74.0 kg에서 72.4 kg, 1.6 kg 감소, 측정 12회" (T8 5.1절 #5) */
function chartLabel(
  metric: BodyMetric,
  series: readonly BodySeries[],
  points: readonly BodyTrendPoint[],
  periodLabel: string,
): string {
  const count = T.measuredCount(points.length);
  if (metric === 'composition') {
    const latest = series
      .map(
        (s) =>
          `${BODY_SERIES[s].label} ${formatSeries(s, seriesSummary(points, s).latest?.value ?? null)}`,
      )
      .join(', ');
    return `${periodLabel} ${BODY_METRIC_LABELS[metric]}, ${latest}, ${count}`;
  }
  const key = series[0];
  const { first, latest, change } = seriesSummary(points, key);
  const label = BODY_SERIES[key].label;
  if (!first || !latest || change === null) {
    return `${periodLabel} ${label} ${formatSeries(key, latest?.value ?? null)}, ${count}`;
  }
  const direction = changeDirection(formatChange(key, change));
  const changeText =
    direction === null
      ? T.noChange
      : `${formatSeries(key, Math.abs(change))} ${direction === 'down' ? T.decrease : T.increase}`;
  return `${periodLabel} ${label} ${formatSeries(key, first.value)}에서 ${formatSeries(key, latest.value)}, ${changeText}, ${count}`;
}

function SingleSummary({
  series,
  points,
  periodLabel,
}: {
  series: BodySeries;
  points: readonly BodyTrendPoint[];
  periodLabel: string;
}) {
  const { latest, change } = seriesSummary(points, series);
  const changeText = change === null ? EMPTY_VALUE : formatChange(series, change);
  const direction = change === null ? null : changeDirection(changeText);
  const Arrow = direction === 'up' ? ArrowUpIcon : direction === 'down' ? ArrowDownIcon : null;

  return (
    <div data-slot="body-summary" className="flex flex-col gap-0.5 tabular-nums">
      <p className="flex items-baseline gap-2">
        <span className="text-3xl font-bold">
          {formatSeries(series, latest?.value ?? null)}
        </span>{' '}
        {latest && (
          <span className="text-sm text-muted-foreground">{formatDate(latest.measuredOn)}</span>
        )}
      </p>{' '}
      <p className="flex items-center gap-1 text-sm">
        <span className="text-muted-foreground">{T.change(periodLabel)}</span>{' '}
        {Arrow && (
          <Arrow
            role="img"
            aria-label={direction === 'down' ? T.decrease : T.increase}
            className="size-4"
          />
        )}
        <span className="font-medium">{changeText}</span>
      </p>
    </div>
  );
}

/**
 * 변형 A 요약: 체중·골격근량·체지방량의 기간 안 가장 최근 값을 나란히 쓴다. 변화량 줄은 생략한다.
 * 체중보다 이른 날짜의 값이면 그 날짜를 괄호로 붙인다.
 */
function CompositionSummary({ points }: { points: readonly BodyTrendPoint[] }) {
  const weightLatest = seriesSummary(points, 'weight').latest;
  return (
    <div data-slot="body-summary" className="flex flex-col gap-0.5 tabular-nums">
      <p className="flex flex-wrap gap-x-3 text-sm">
        {SERIES_BY_METRIC.composition.map((s) => {
          const latest = seriesSummary(points, s).latest;
          const otherDay = latest && weightLatest && latest.measuredOn !== weightLatest.measuredOn;
          return (
            <span key={s}>
              {BODY_SERIES[s].label}{' '}
              <span className="font-semibold">{formatSeries(s, latest?.value ?? null)}</span>
              {otherDay && ` (${formatMonthDay(latest.measuredOn)})`}{' '}
            </span>
          );
        })}
      </p>{' '}
      {weightLatest && (
        <p className="text-sm text-muted-foreground">{formatDate(weightLatest.measuredOn)}</p>
      )}
    </div>
  );
}

/** 범례: 선 모양 + 라벨. 누르면 그 계열을 숨기거나 다시 보인다 (T8 5.1절 변형 A) */
function SeriesLegend({
  series,
  points,
  hidden,
  onToggle,
}: {
  series: readonly BodySeries[];
  points: readonly BodyTrendPoint[];
  hidden: ReadonlySet<BodySeries>;
  onToggle: (series: BodySeries) => void;
}) {
  return (
    <ul aria-label={T.legend} className="flex flex-wrap gap-2 text-sm">
      {series.map((s) => {
        const spec = BODY_SERIES[s];
        const empty = seriesValues(points, s).length === 0;
        return (
          <li key={s}>
            <button
              type="button"
              aria-pressed={!empty && !hidden.has(s)}
              disabled={empty}
              onClick={() => onToggle(s)}
              className={cn(
                'hit-area flex h-8 items-center gap-1.5 rounded-md px-2',
                (empty || hidden.has(s)) && 'text-muted-foreground',
                hidden.has(s) && 'line-through',
              )}
            >
              <LegendSwatch spec={spec} />
              {spec.label}
              {empty && ` ${T.noRecord}`}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function LegendSwatch({ spec }: { spec: BodySeriesSpec }) {
  return (
    <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8">
      <line
        x1="0"
        y1="4"
        x2="20"
        y2="4"
        stroke={spec.color}
        strokeWidth={spec.strokeWidth}
        strokeDasharray={spec.strokeDasharray}
      />
    </svg>
  );
}

/** 측정 기록 목록 #6 (T8 5.1절). 기간 안 기록, 측정일 내림차순 */
function RecordList({ measurements }: { measurements: readonly BodyMeasurement[] }) {
  const navigate = useNavigate();
  const { requestDelete, dialog } = useBodyMeasurementDelete();
  return (
    <div className="mx-4 mt-6 flex flex-col">
      <h2 className="pb-2 text-base font-bold">{T.records(measurements.length)}</h2>
      <ul aria-label={T.recordList} className="flex flex-col">
        {measurements.map((m) => (
          <RecordRow
            key={m.id}
            measurement={m}
            onEdit={() => void navigate(`/body/${m.id}/edit`)}
            onDelete={() => requestDelete(m)}
          />
        ))}
      </ul>
      {dialog}
    </div>
  );
}

function RecordRow({
  measurement: m,
  onEdit,
  onDelete,
}: {
  measurement: BodyMeasurement;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex items-start gap-1 border-t py-2 first:border-t-0">
      <Link
        to={`/body/${m.id}/edit`}
        className="hit-area flex min-w-0 flex-1 flex-col gap-0.5 py-1"
      >
        <span className="text-sm font-medium">{formatRecentDate(m.measuredOn)}</span>{' '}
        <span className="grid grid-cols-2 gap-x-4 text-sm tabular-nums">
          <span>
            {T.weight} {formatBodyKg(m.weightKg)}
          </span>{' '}
          <span>
            {T.bodyFatPercent} {formatBodyFatPercent(m.bodyFatPercent)}
          </span>{' '}
          <span>
            {T.skeletalMuscle} {formatBodyKg(m.skeletalMuscleKg)}
          </span>{' '}
          <span>
            {T.bodyFatMass} {formatBodyKg(bodyFatMassKg(m))}
          </span>
        </span>
      </Link>
      <RowMenu date={m.measuredOn} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

function RowMenu({
  date,
  onEdit,
  onDelete,
}: {
  date: LocalDate;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={T.rowMenu(formatMonthDay(date))}
        className="flex touch-target items-center justify-center rounded-md"
      >
        <EllipsisVerticalIcon aria-hidden="true" className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <PencilIcon aria-hidden="true" />
          {T.edit}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2Icon aria-hidden="true" />
          {T.delete}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BodySkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-[200px] w-full" />
    </div>
  );
}
