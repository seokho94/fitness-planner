import { addDays } from 'date-fns';
import { CalendarDaysIcon, ChevronRightIcon, TriangleAlertIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { parseLocalDate, weekStartOf } from '@/domain/date';
import {
  formatDateRange,
  formatDuration,
  formatRecentDate,
  formatSetCount,
  formatTime,
  formatVolume,
} from '@/domain/format';
import type { SessionListItem, SessionWeekGroup } from '@/domain/stats';
import type { LocalDate, UUID } from '@/domain/types';
import { useSessionHistory, type SessionHistoryResult } from '@/state/useSessionHistory';
import { EmptyState, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { useToday } from '../home/useToday';
import { HISTORY_TEXTS as T } from './historyTexts';

type HistoryView = 'list' | 'calendar';

const VIEWS: Array<{ value: HistoryView; label: string }> = [
  { value: 'list', label: T.viewList },
  { value: 'calendar', label: T.viewCalendar },
];

/** `?view=` 값. 없거나 잘못된 값은 목록이다(IA 2.1절) */
function viewOf(params: URLSearchParams): HistoryView {
  return params.get('view') === 'calendar' ? 'calendar' : 'list';
}

/**
 * S-11 히스토리 `/history` (T7 4.1절). 목록 보기는 완료한 세션을 월요일 시작 주로 묶어 최신순으로 보여 준다.
 * 캘린더 보기(F-ST-02, T7 5.1절)는 자리만 둔다.
 */
export function HistoryPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = viewOf(params);

  const changeView = (next: HistoryView) => {
    setParams(
      (prev) => {
        const nextParams = new URLSearchParams(prev);
        nextParams.set('view', next);
        return nextParams;
      },
      { replace: true },
    );
  };

  return (
    <>
      <PageHeader
        title={T.title}
        actions={
          <Button type="button" variant="ghost" onClick={() => void navigate('/history/stats')}>
            {T.stats}
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        }
      />
      <div data-screen="S-11" className="flex flex-col">
        <div role="tablist" aria-label={T.viewTabs} className="flex gap-1 border-b px-4 py-2">
          {VIEWS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => changeView(value)}
              className={cn(
                'touch-target rounded-md px-4 text-sm',
                view === value ? 'bg-secondary font-semibold' : 'text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'list' ? (
          <SessionList />
        ) : (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">{T.calendarPending}</p>
        )}
      </div>
    </>
  );
}

type ReadyHistory = Extract<SessionHistoryResult, { status: 'ready' }>;

/** 목록 보기 (T7 4.1.1~4.1.4절) */
function SessionList() {
  const navigate = useNavigate();
  const today = useToday();
  const { result, limit, loadMore, retry } = useSessionHistory();
  // 다음 묶음을 읽다 실패해도 이미 보인 항목은 남긴다(T7 4.1.4절).
  const [shown, setShown] = useState<ReadyHistory | null>(null);
  if (result.status === 'ready' && result !== shown) setShown(result);
  const current = result.status === 'ready' ? result : shown;
  const moreFailed = result.status === 'error' && current !== null;

  if (result.status === 'error' && !moreFailed) {
    return <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />;
  }

  return (
    <LoadingRegion loading={current === null} skeleton={<ListSkeleton />}>
      {current?.weeks.length === 0 && (
        <EmptyState
          icon={CalendarDaysIcon}
          title={T.emptyTitle}
          description={T.emptyDescription}
          // 세션은 홈에서만 시작한다. 진행 중 세션이 있어도 활성이다(I-29).
          action={{ label: T.startWorkout, onClick: () => void navigate('/') }}
        />
      )}
      {current && current.weeks.length > 0 && (
        <>
          {current.weeks.map((week) => (
            <WeekSection
              key={week.weekStart}
              week={week}
              today={today}
              routineNames={current.routineNames}
            />
          ))}
          {moreFailed ? (
            <p
              role="alert"
              className="flex items-center justify-center gap-2 px-4 py-4 text-sm text-destructive"
            >
              <TriangleAlertIcon aria-hidden="true" className="size-4" />
              {T.moreFailed}
              <Button type="button" variant="outline" size="sm" onClick={retry}>
                {RETRY_LABEL}
              </Button>
            </p>
          ) : (
            current.hasMore && (
              <LoadMoreSentinel
                // 같은 한도로 다시 보이면 다시 부르지 않도록, 읽는 중에는 감시를 멈춘다.
                active={result.status === 'ready' && result.limit === limit}
                onVisible={loadMore}
              />
            )
          )}
        </>
      )}
    </LoadingRegion>
  );
}

interface WeekSectionProps {
  week: SessionWeekGroup;
  today: LocalDate;
  routineNames: ReadonlyMap<UUID, string>;
}

/** 주 머리글과 그 주 세션 항목 (T7 4.1.1절 #3·#4) */
function WeekSection({ week, today, routineNames }: WeekSectionProps) {
  const start = parseLocalDate(week.weekStart);
  const now = parseLocalDate(today);
  const thisWeek = weekStartOf(today);
  const label =
    week.weekStart === thisWeek
      ? T.thisWeek
      : week.weekStart === weekStartOf(addDays(parseLocalDate(thisWeek), -7))
        ? T.lastWeek
        : null;
  const range = formatDateRange(start, addDays(start, 6), now);
  const headingId = `history-week-${week.weekStart}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      <div className="border-b bg-muted/40 px-4 py-2">
        <h2 id={headingId} className="text-sm font-semibold">
          {label && <span className="mr-1">{label}</span>}{' '}
          <span className={cn(label && 'font-normal text-muted-foreground')}>{range}</span>
        </h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {T.weekSummary(week.sessionCount, formatVolume(week.volumeKg))}
        </p>
      </div>
      <ul className="flex flex-col">
        {week.items.map((item) => (
          <li key={item.session.id}>
            <SessionCard item={item} now={now} routineNames={routineNames} />
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SessionCardProps {
  item: SessionListItem;
  now: Date;
  routineNames: ReadonlyMap<UUID, string>;
}

/** 세션 항목. 누르면 S-12 (T7 4.1.1절 #4) */
function SessionCard({ item, now, routineNames }: SessionCardProps) {
  const { session } = item;
  const name = (session.routineId && routineNames.get(session.routineId)) || T.emptySession;
  return (
    <Link
      to={`/history/sessions/${session.id}`}
      className="flex items-center gap-2 border-b px-4 py-3 hover:bg-muted/40"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-muted-foreground tabular-nums">
          {formatRecentDate(item.localDate, now)} {formatTime(session.startedAt)}
        </span>
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-base font-semibold">{name}</span>
          <span className="shrink-0 tabular-nums">{formatVolume(item.volumeKg)}</span>
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {[
            formatDuration(item.durationSec),
            T.exerciseCount(item.exerciseCount),
            formatSetCount(item.setCount),
          ].join('  ')}
        </span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

/** 목록 끝이 보이면 다음 묶음을 읽는다(T7 4.1.1절 #5) */
function LoadMoreSentinel({ active, onVisible }: { active: boolean; onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!active || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onVisible();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, onVisible]);
  return <div ref={ref} data-testid="history-load-more" className="h-8" />;
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}
