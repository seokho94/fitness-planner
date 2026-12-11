import { ChevronRightIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { TrackingType } from '@/domain/enums';
import { formatDate } from '@/domain/format';
import {
  METRICS_BY_TRACKING_TYPE,
  STATS_RANGES,
  exerciseTrend,
  isInRange,
  isStatsRange,
  parseExerciseMetric,
  parseStatsRange,
  resolveRange,
  trendSummary,
  type ExerciseMetric,
  type ExerciseSessionRecord,
  type StatsRange,
} from '@/domain/stats';
import type { Exercise, UUID } from '@/domain/types';
import { useExerciseStats } from '@/state/useExerciseStats';
import { BarTrendChart, ChartEmptyState, LineTrendChart } from '@/ui/charts';
import { EmptyState, FilterChipGroup, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import {
  HISTORY_TEXTS as T,
  METRIC_LABELS,
  RANGE_LABELS,
  RANGE_PERIOD_LABELS,
} from './exerciseHistoryTexts';
import {
  CHART_METRIC,
  formatMetricValue,
  isLineMetric,
  sessionFooter,
  summaryBestLabel,
  toBucketData,
  toSessionData,
  toSetRows,
  toTableRows,
  usesBuckets,
} from './exerciseHistoryView';

const METRIC_PARAM = 'metric';
const RANGE_PARAM = 'range';
const PAGE_SIZE = 10;
const RANGE_OPTIONS = STATS_RANGES.map((value) => ({ value, label: RANGE_LABELS[value] }));

function searchString(params: URLSearchParams): string {
  const text = params.toString();
  return text ? `?${text}` : '';
}

/**
 * S-03 추이·기록 영역 `?metric=&range=` (T7 4.2절, F-ST-03). 지표 탭·기간 필터는 차트와 요약에만 적용하고,
 * 기록 목록은 기간과 무관하게 전체를 최신순으로 보여 준다. 삭제된 운동도 같은 화면을 읽기 전용으로 쓴다.
 */
export function ExerciseHistorySection({ exercise }: { exercise: Exercise }) {
  const { result, retry } = useExerciseStats(exercise.id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const metricParam = searchParams.get(METRIC_PARAM);
  const rangeParam = searchParams.get(RANGE_PARAM);
  const metric = parseExerciseMetric(metricParam, exercise.trackingType);
  const range = parseStatsRange(rangeParam);

  const replaceParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      next.set(key, value);
      void navigate({ search: searchString(next) }, { replace: true });
    },
    [searchParams, navigate],
  );

  // 유형과 맞지 않는 metric, 잘못된 range는 기본값으로 replace한다(T7 3.1절, 4.2.2절).
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let changed = false;
    if (metricParam !== null && metricParam !== metric) {
      next.set(METRIC_PARAM, metric);
      changed = true;
    }
    if (rangeParam !== null && !isStatsRange(rangeParam)) {
      next.set(RANGE_PARAM, range);
      changed = true;
    }
    if (changed) void navigate({ search: searchString(next) }, { replace: true });
  }, [metricParam, rangeParam, metric, range, searchParams, navigate]);

  return (
    <LoadingRegion loading={result.status === 'loading'} skeleton={<HistorySkeleton />}>
      {result.status === 'error' ? (
        <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />
      ) : result.status === 'ready' && result.records.length === 0 ? (
        <EmptyState title={T.emptyTitle} description={T.emptyDescription} />
      ) : result.status === 'ready' ? (
        <div className="flex flex-col">
          <TrendCard
            exercise={exercise}
            records={result.records}
            metric={metric}
            range={range}
            onMetricChange={(value) => replaceParam(METRIC_PARAM, value)}
            onRangeChange={(value) => replaceParam(RANGE_PARAM, value)}
          />
          <RecordList
            records={result.records}
            trackingType={exercise.trackingType}
            routineNames={result.routineNames}
          />
        </div>
      ) : null}
    </LoadingRegion>
  );
}

interface TrendCardProps {
  exercise: Exercise;
  records: readonly ExerciseSessionRecord[];
  metric: ExerciseMetric;
  range: StatsRange;
  onMetricChange: (metric: ExerciseMetric) => void;
  onRangeChange: (range: StatsRange) => void;
}

function TrendCard({
  exercise,
  records,
  metric,
  range,
  onMetricChange,
  onRangeChange,
}: TrendCardProps) {
  const [asTable, setAsTable] = useState(false);
  const now = new Date();
  // `all`은 이 운동의 첫 기록부터 본다. 기록 목록은 최신순이라 마지막 항목이 첫 기록이다.
  const firstStartedAt = records.at(-1)?.session.startedAt ?? null;
  const resolved = resolveRange(range, now, firstStartedAt);
  const points = exerciseTrend(records, metric, resolved);
  const hasRecordInRange = records.some((r) => isInRange(r.session.startedAt, resolved));
  const summary = trendSummary(points);
  const title = `${exercise.name} ${METRIC_LABELS[metric]}`;
  const periodLabel = RANGE_PERIOD_LABELS[range];

  let emptyState;
  if (!hasRecordInRange) {
    emptyState = (
      <ChartEmptyState
        title={T.rangeEmptyTitle}
        action={
          range !== 'all' && (
            <Button type="button" variant="outline" size="sm" onClick={() => onRangeChange('all')}>
              {T.showAllRange}
            </Button>
          )
        }
      />
    );
  } else if (metric === 'e1rm') {
    emptyState = <ChartEmptyState title={T.noOneRmTitle} description={T.noOneRmDescription} />;
  } else {
    emptyState = <ChartEmptyState title={T.rangeEmptyTitle} />;
  }

  let chart;
  if (points.length === 0) {
    chart = emptyState;
  } else if (asTable) {
    chart = (
      <TrendTable
        metric={metric}
        rows={toTableRows(metric, points, resolved, (p) => formatDate(p.startedAt, now))}
      />
    );
  } else if (isLineMetric(metric)) {
    chart = (
      <LineTrendChart
        title={title}
        metric={CHART_METRIC[metric] as 'oneRm' | 'maxReps' | 'maxDuration'}
        data={toSessionData(points)}
        periodLabel={periodLabel}
        emptyState={emptyState}
      />
    );
  } else {
    const barMetric = CHART_METRIC[metric] as 'volume' | 'totalReps' | 'totalDuration';
    chart = usesBuckets(resolved) ? (
      <BarTrendChart
        title={title}
        metric={barMetric}
        buckets={toBucketData(points, resolved)}
        unit={resolved.bucket}
        periodLabel={periodLabel}
        emptyState={emptyState}
      />
    ) : (
      <BarTrendChart
        title={title}
        metric={barMetric}
        sessions={toSessionData(points)}
        periodLabel={periodLabel}
        emptyState={emptyState}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 border-t px-4 py-4">
      <MetricTabs
        metrics={METRICS_BY_TRACKING_TYPE[exercise.trackingType]}
        value={metric}
        onChange={onMetricChange}
      />
      <FilterChipGroup
        type="single"
        label={T.rangeFilter}
        options={RANGE_OPTIONS}
        value={range}
        onChange={(value) => onRangeChange(value as StatsRange)}
      />
      {points.length > 0 && (
        <p className="flex flex-wrap gap-x-4 text-sm tabular-nums">
          <span>
            {T.latest} {formatMetricValue(metric, summary.latest)}
          </span>{' '}
          <span>
            {summaryBestLabel(metric)}{' '}
            {formatMetricValue(metric, isLineMetric(metric) ? summary.best : summary.total)}
          </span>
        </p>
      )}
      {chart}
      {points.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          aria-expanded={asTable}
          onClick={() => setAsTable((v) => !v)}
        >
          {asTable ? T.showChart : T.showTable}
        </Button>
      )}
    </div>
  );
}

function MetricTabs({
  metrics,
  value,
  onChange,
}: {
  metrics: readonly ExerciseMetric[];
  value: ExerciseMetric;
  onChange: (metric: ExerciseMetric) => void;
}) {
  return (
    <div role="tablist" aria-label={T.metricTabs} className="flex rounded-lg bg-muted p-1">
      {metrics.map((m) => {
        const selected = m === value;
        return (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(m)}
            className={cn(
              'hit-area h-9 flex-1 rounded-md text-sm font-medium transition-colors',
              selected ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            {METRIC_LABELS[m]}
          </button>
        );
      })}
    </div>
  );
}

function TrendTable({
  metric,
  rows,
}: {
  metric: ExerciseMetric;
  rows: ReturnType<typeof toTableRows>;
}) {
  const withBasis = metric === 'e1rm';
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">{METRIC_LABELS[metric]}</caption>
      <thead className="text-left text-muted-foreground">
        <tr>
          <th scope="col" className="py-1 font-normal">
            {T.tableDate}
          </th>
          <th scope="col" className="py-1 font-normal">
            {METRIC_LABELS[metric]}
          </th>
          {withBasis && (
            <th scope="col" className="py-1 font-normal">
              {T.tableBasis}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t">
            <td className="py-1.5">{row.date}</td>
            <td className="py-1.5">{row.value}</td>
            {withBasis && <td className="py-1.5">{row.basis ?? ''}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RecordList({
  records,
  trackingType,
  routineNames,
}: {
  records: readonly ExerciseSessionRecord[];
  trackingType: TrackingType;
  routineNames: ReadonlyMap<UUID, string>;
}) {
  const [count, setCount] = useState(PAGE_SIZE);
  const now = useMemo(() => new Date(), []);
  const visible = records.slice(0, count);

  return (
    <div className="flex flex-col border-t">
      <h3 className="px-4 pt-4 pb-2 text-base font-semibold">{T.records}</h3>
      <ul aria-label={T.recordList} className="flex flex-col">
        {visible.map((record) => (
          <RecordItem
            key={record.session.id}
            record={record}
            trackingType={trackingType}
            routineName={
              record.session.routineId ? routineNames.get(record.session.routineId) : undefined
            }
            now={now}
          />
        ))}
      </ul>
      {records.length > count && (
        <div className="px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setCount((n) => n + PAGE_SIZE)}
          >
            {T.more}
          </Button>
        </div>
      )}
    </div>
  );
}

function RecordItem({
  record,
  trackingType,
  routineName,
  now,
}: {
  record: ExerciseSessionRecord;
  trackingType: TrackingType;
  routineName: string | undefined;
  now: Date;
}) {
  const [left, right] = sessionFooter(record, trackingType);
  const dateText = formatDate(record.session.startedAt, now);
  return (
    <li className="border-t px-4 py-3">
      <Link
        to={`/history/sessions/${record.session.id}`}
        className="hit-area flex items-center gap-2 py-1 text-sm font-medium"
      >
        <span>{dateText}</span>
        {routineName && (
          <span className="min-w-0 truncate text-muted-foreground">{routineName}</span>
        )}
        <ChevronRightIcon
          aria-hidden="true"
          className="ml-auto size-4 shrink-0 text-muted-foreground"
        />
      </Link>
      <ol className="mt-1 flex flex-col text-sm tabular-nums">
        {toSetRows(record, trackingType).map((row) => (
          <li key={row.key} className="flex flex-col py-0.5">
            <span className="flex gap-3">
              <span className="w-5 text-muted-foreground">{row.mark}</span> <span>{row.value}</span>
              {row.aside && (
                <>
                  {' '}
                  <span className="ml-auto text-muted-foreground">{row.aside}</span>
                </>
              )}
            </span>
            {row.note && <span className="pl-8 text-xs text-muted-foreground">{row.note}</span>}
          </li>
        ))}
      </ol>
      <p className="mt-1 flex flex-wrap gap-x-4 text-sm font-medium tabular-nums">
        <span>{left}</span> <span>{right}</span>
      </p>
    </li>
  );
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-3 border-t px-4 py-4">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-[200px] w-full" />
    </div>
  );
}
