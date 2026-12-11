import { addDays } from 'date-fns';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BarChart3Icon,
  ChevronRightIcon,
  MinusIcon,
} from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { PeriodStats } from '@/data/statsService';
import { toLocalDate } from '@/domain/date';
import { formatDelta, formatOneRepMax, formatSetSummary, formatVolume } from '@/domain/format';
import {
  isStatsRange,
  parseStatsRange,
  STATS_RANGES,
  trendSummary,
  type StatsRange,
  type TrendPoint,
} from '@/domain/stats';
import type { Exercise, UUID } from '@/domain/types';
import { useStatsOverview, type OneRepMaxSelection } from '@/state/useStatsOverview';
import {
  BarTrendChart,
  ChartEmptyState,
  LineTrendChart,
  MuscleSetsChart,
  MUSCLE_LABELS,
  formatMuscleSets,
  type BucketDatum,
  type SessionDatum,
} from '@/ui/charts';
import { formatBucketPeriod, formatMonthDayWeekday } from '@/ui/charts/format';
import { EmptyState, FilterChipGroup, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { PageHeader } from '../../layout/PageHeader';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { RANGE_LABELS, STATS_TEXTS as T } from './statsTexts';

/** 운동별 볼륨 카드에 처음 보이는 개수 (T7 4.3.1절 #5) */
const TOP_EXERCISES = 5;

const RANGE_OPTIONS = STATS_RANGES.map((value) => ({ value, label: RANGE_LABELS[value] }));

/**
 * S-13 통계 `/history/stats?range=&exercise=` (T7 4.3·4.4절).
 * 기간 필터, 기간 볼륨, 부위별 세트 수(T7 5.2절), 운동별 볼륨, 추정 1RM 추이 카드를 한 열로 쌓는다.
 */
export function StatsPage() {
  const onBack = useHeaderBack();
  const [params, setParams] = useSearchParams();
  const rawRange = params.get('range');
  const range = parseStatsRange(rawRange);
  const exerciseParam = params.get('exercise');
  const { result, retry } = useStatsOverview(range, exerciseParam);

  const updateParams = (change: (next: URLSearchParams) => void) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        change(next);
        return next;
      },
      { replace: true },
    );
  };

  // 잘못된 range는 기본값으로 바꾼다 (T7 3.1절)
  const invalidRange = rawRange !== null && !isStatsRange(rawRange);
  // 후보에 없는 exercise는 기본 선택으로 바꾼다 (T7 4.4.1절 #1)
  const resolvedExercise =
    result.status === 'ready' && result.requestedExerciseId === exerciseParam
      ? (result.oneRepMax?.exerciseId ?? null)
      : undefined;
  const staleExercise =
    exerciseParam !== null && resolvedExercise !== undefined && resolvedExercise !== exerciseParam;
  useEffect(() => {
    if (!invalidRange && !staleExercise) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (invalidRange) next.set('range', range);
        if (staleExercise) {
          if (resolvedExercise) next.set('exercise', resolvedExercise);
          else next.delete('exercise');
        }
        return next;
      },
      { replace: true },
    );
  }, [invalidRange, staleExercise, range, resolvedExercise, setParams]);

  const changeRange = (next: StatsRange) => updateParams((p) => p.set('range', next));
  const changeExercise = (id: UUID) => updateParams((p) => p.set('exercise', id));

  return (
    <>
      <PageHeader title={T.title} onBack={onBack} />
      <div
        data-screen="S-13"
        className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 py-3"
      >
        {result.status === 'error' ? (
          <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />
        ) : (
          <LoadingRegion loading={result.status === 'loading'} skeleton={<StatsSkeleton />}>
            {result.status === 'empty' && (
              <EmptyState
                icon={BarChart3Icon}
                title={T.emptyTitle}
                description={T.emptyDescription}
              />
            )}
            {result.status === 'ready' && (
              <div className="flex flex-col gap-4">
                <FilterChipGroup
                  type="single"
                  label={T.rangeFilter}
                  options={RANGE_OPTIONS}
                  value={range}
                  onChange={(value) => changeRange(parseStatsRange(value))}
                />
                <PeriodVolumeCard stats={result.stats} onShowAll={() => changeRange('all')} />
                <MuscleSetsCard stats={result.stats} range={range} />
                {result.stats.volume.sessionCount > 0 && (
                  <>
                    <ExerciseVolumeCard stats={result.stats} range={range} />
                    <OneRepMaxCard
                      stats={result.stats}
                      selection={result.oneRepMax}
                      range={range}
                      onSelect={changeExercise}
                    />
                  </>
                )}
              </div>
            )}
          </LoadingRegion>
        )}
      </div>
    </>
  );
}

function Card({ title, children }: { title: ReactNode; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-2xl bg-card p-4">
      <h2 id={headingId} className="text-base font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** `표로 보기` 버튼과 펼친 표 (T7 7.2절: 툴팁과 같은 값) */
function TableToggle({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: string[][];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? T.hideTable : T.showTable}
        </Button>
      </div>
      {open && (
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-left text-muted-foreground">
              {head.map((h) => (
                <th key={h} scope="col" className="py-1 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} className="border-t">
                {row.map((cell, i) => (
                  <td key={i} className="py-1">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function toBucketData(stats: PeriodStats): BucketDatum[] {
  return stats.range.buckets.map((bucket, i) => {
    const volume = stats.volume.buckets[i]!;
    return {
      key: bucket.key,
      start: bucket.key,
      endInclusive: toLocalDate(addDays(bucket.endExclusive, -1)),
      value: volume.volumeKg,
      sessionCount: volume.sessionCount,
    };
  });
}

function DeltaIcon({ value }: { value: number }) {
  const Icon =
    Math.round(value) > 0 ? ArrowUpIcon : Math.round(value) < 0 ? ArrowDownIcon : MinusIcon;
  return <Icon aria-hidden="true" className="size-4" />;
}

/** 기간 볼륨 요약과 차트 (T7 4.3.1절 #2·#3, 4.3.4절) */
function PeriodVolumeCard({ stats, onShowAll }: { stats: PeriodStats; onShowAll: () => void }) {
  const { volume, range } = stats;
  const monthly = range.bucket === 'month';
  const title = monthly ? T.monthlyVolume : T.weeklyVolume;
  const data = toBucketData(stats);
  const current = volume.buckets.at(-1);
  const previous = volume.buckets.at(-2);

  let body: ReactNode;
  if (volume.sessionCount === 0) {
    body = (
      <ChartEmptyState
        title={T.noSessionsInRange}
        action={
          <Button type="button" variant="outline" onClick={onShowAll}>
            {T.showAllRange}
          </Button>
        }
      />
    );
  } else if (!volume.hasWeightReps) {
    body = <ChartEmptyState title={T.noWeightReps} description={T.noWeightRepsDescription} />;
  } else {
    const delta =
      current && previous && previous.volumeKg > 0 ? current.volumeKg - previous.volumeKg : null;
    body = (
      <>
        <div className="flex flex-col gap-0.5 tabular-nums">
          <p>
            <span className="text-muted-foreground">{monthly ? T.thisMonth : T.thisWeek}</span>{' '}
            <span className="text-lg font-semibold">{formatVolume(current?.volumeKg ?? 0)}</span>
          </p>
          {delta !== null && (
            <p className="flex items-center gap-1 text-sm">
              <span className="text-muted-foreground">
                {monthly ? T.vsLastMonth : T.vsLastWeek}
              </span>{' '}
              <DeltaIcon value={delta} />
              <span>{formatDelta(delta, 'volume')}</span>
            </p>
          )}
        </div>
        <BarTrendChart
          title={title}
          metric="volume"
          buckets={data}
          unit={range.bucket}
          emptyState={
            <ChartEmptyState title={T.noWeightReps} description={T.noWeightRepsDescription} />
          }
        />
        <TableToggle
          caption={title}
          head={[T.colPeriod, T.colVolume, T.colSessions]}
          rows={data.map((d) => [
            formatBucketPeriod(d.start, d.endInclusive, range.bucket),
            formatVolume(d.value),
            T.sessionCount(d.sessionCount),
          ])}
        />
      </>
    );
  }
  return <Card title={title}>{body}</Card>;
}

/** 부위별 세트 수 (T7 5.2절, F-ST-06). 0세트 부위는 숨기고 `모든 부위 보기`로 13개를 펼친다 */
function MuscleSetsCard({ stats, range }: { stats: PeriodStats; range: StatsRange }) {
  const [expanded, setExpanded] = useState(false);
  const all = stats.muscleSets;
  const trained = all.filter((m) => m.sets > 0);
  const shown = expanded ? all : trained;

  if (trained.length === 0) {
    return (
      <Card title={T.muscleSets}>
        <ChartEmptyState title={T.noSessionsInRange} />
      </Card>
    );
  }
  return (
    <Card title={T.muscleSets}>
      <MuscleSetsChart title={T.muscleSets} data={shown} periodLabel={RANGE_LABELS[range]} />
      {!expanded && trained.length < all.length && (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => setExpanded(true)}>
            {T.showAllMuscles}
          </Button>
        </div>
      )}
      <TableToggle
        caption={T.muscleSets}
        head={[T.colMuscle, T.colSets]}
        rows={shown.map((m) => [MUSCLE_LABELS[m.muscle], formatMuscleSets(m)])}
      />
    </Card>
  );
}

function exerciseName(exercises: ReadonlyMap<UUID, Exercise>, id: UUID): string {
  return exercises.get(id)?.name ?? T.unknownExercise;
}

/** 운동별 볼륨 순위 (T7 4.3.1절 #5) */
function ExerciseVolumeCard({ stats, range }: { stats: PeriodStats; range: StatsRange }) {
  const [expanded, setExpanded] = useState(false);
  const list = stats.exerciseVolumes;
  const shown = expanded ? list : list.slice(0, TOP_EXERCISES);
  const title = (
    <>
      {T.exerciseVolume}{' '}
      {list.length > TOP_EXERCISES && !expanded && (
        <span className="text-sm font-normal text-muted-foreground">{T.exerciseVolumeTop}</span>
      )}
    </>
  );

  if (!stats.volume.hasWeightReps || list.length === 0) {
    return (
      <Card title={T.exerciseVolume}>
        <ChartEmptyState title={T.noWeightReps} description={T.noWeightRepsDescription} />
      </Card>
    );
  }
  return (
    <Card title={title}>
      <ul className="-mx-4 flex flex-col">
        {shown.map(({ exerciseId, volumeKg }) => (
          <li key={exerciseId}>
            <Link
              to={`/exercises/${exerciseId}?metric=volume&range=${range}`}
              className="flex items-center gap-2 px-4 py-2 hover:bg-accent"
            >
              <span className="min-w-0 flex-1 truncate">
                {exerciseName(stats.exercises, exerciseId)}
              </span>
              <span className="shrink-0 tabular-nums">{formatVolume(volumeKg)}</span>
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ul>
      {list.length > TOP_EXERCISES && !expanded && (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => setExpanded(true)}>
            {T.showAll}
          </Button>
        </div>
      )}
    </Card>
  );
}

function toSessionData(trend: readonly TrendPoint[]): SessionDatum[] {
  return trend.map((p) => ({
    sessionId: p.sessionId,
    t: new Date(p.startedAt).getTime(),
    value: p.value,
    basis:
      typeof p.basisSet?.weight === 'number' && typeof p.basisSet.reps === 'number'
        ? { weight: p.basisSet.weight, reps: p.basisSet.reps }
        : undefined,
  }));
}

interface OneRepMaxCardProps {
  stats: PeriodStats;
  selection: OneRepMaxSelection | null;
  range: StatsRange;
  onSelect: (exerciseId: UUID) => void;
}

/** 추정 1RM 추이 (T7 4.4.1절) */
function OneRepMaxCard({ stats, selection, range, onSelect }: OneRepMaxCardProps) {
  const selectId = useId();
  if (selection === null) {
    return (
      <Card title={T.oneRepMax}>
        <ChartEmptyState title={T.noOneRepMax} description={T.noOneRepMaxDescription} />
      </Card>
    );
  }
  const { exerciseId, trend } = selection;
  const name = exerciseName(stats.exercises, exerciseId);
  const summary = trendSummary(trend);
  return (
    <Card title={T.oneRepMax}>
      <label htmlFor={selectId} className="sr-only">
        {T.exerciseSelect}
      </label>
      <select
        id={selectId}
        value={exerciseId}
        onChange={(e) => onSelect(e.target.value)}
        className="touch-target w-full rounded-md border border-input bg-background px-3 text-base"
      >
        {stats.oneRepMaxCandidates.map((c) => (
          <option key={c.exerciseId} value={c.exerciseId}>
            {exerciseName(stats.exercises, c.exerciseId)}
          </option>
        ))}
      </select>
      <p className="flex gap-4 tabular-nums">
        <span>
          <span className="text-muted-foreground">{T.latest}</span>{' '}
          {formatOneRepMax(summary.latest)}
        </span>
        <span>
          <span className="text-muted-foreground">{T.best}</span> {formatOneRepMax(summary.best)}
        </span>
      </p>
      <LineTrendChart
        title={`${name} 추정 1RM`}
        metric="oneRm"
        data={toSessionData(trend)}
        periodLabel={RANGE_LABELS[range]}
      />
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <TableToggle
            caption={`${name} ${T.oneRepMax}`}
            head={[T.colDate, T.colOneRepMax, T.colBasis]}
            rows={trend.map((p) => [
              formatMonthDayWeekday(new Date(p.startedAt).getTime()),
              formatOneRepMax(p.value),
              p.basisSet ? formatSetSummary(p.basisSet.weight, p.basisSet.reps) : '',
            ])}
          />
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={`/exercises/${exerciseId}?metric=e1rm&range=${range}`}>
            {T.exerciseDetail}
            <ChevronRightIcon aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}

function StatsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-[280px] w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
