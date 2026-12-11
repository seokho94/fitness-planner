import { format } from 'date-fns';
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { parseLocalDate } from '@/domain/date';
import { formatDate, formatMonthTitle, formatVolume } from '@/domain/format';
import {
  addMonthKey,
  buildMonthCalendar,
  monthStartOf,
  resolveCalendarMonth,
  type CalendarDay,
} from '@/domain/stats';
import type { LocalDate, UUID } from '@/domain/types';
import { useMonthCalendar } from '@/state/useMonthCalendar';
import { BottomSheet, EmptyState, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import { useToday } from '../home/useToday';
import { HISTORY_TEXTS as T } from './historyTexts';
import { SessionCard } from './SessionCard';

/**
 * S-11 캘린더 보기 `?view=calendar&month=YYYY-MM` (T7 5.1절, F-ST-02).
 * 월요일 시작 달력에 운동한 날을 표시하고, 달력 아래에 그 달 세션 수와 볼륨을 보여 준다.
 */
export function HistoryCalendar() {
  const navigate = useNavigate();
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const raw = params.get('month');
  // 첫 세션을 읽기 전에는 이번 달 뒤만 자른다. 첫 세션의 달보다 앞이면 읽은 뒤 바꾼다.
  const requested = resolveCalendarMonth(raw, today, undefined).month;
  const { result, retry } = useMonthCalendar(requested);
  const [openDay, setOpenDay] = useState<CalendarDay | null>(null);

  const bounds =
    result.status === 'ready' ? resolveCalendarMonth(raw, today, result.firstSessionDate) : null;
  // 잘못되었거나 갈 수 없는 달은 고쳐 쓴다. `month`가 없으면(이번 달) 그대로 둔다.
  const replaceMonth =
    bounds &&
    result.status === 'ready' &&
    result.month === requested &&
    raw !== null &&
    raw !== bounds.month
      ? bounds.month
      : null;
  useEffect(() => {
    if (replaceMonth === null) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('month', replaceMonth);
        return next;
      },
      { replace: true },
    );
  }, [replaceMonth, setParams]);

  const moveTo = (month: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('month', month);
        return next;
      },
      { replace: true },
    );
  };

  if (result.status === 'error') {
    return <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />;
  }

  return (
    <LoadingRegion loading={result.status === 'loading'} skeleton={<CalendarSkeleton />}>
      {result.status === 'ready' && result.firstSessionDate === null && (
        <EmptyState
          icon={CalendarDaysIcon}
          title={T.emptyTitle}
          description={T.emptyDescription}
          action={{ label: T.startWorkout, onClick: () => void navigate('/') }}
        />
      )}
      {result.status === 'ready' && result.firstSessionDate !== null && bounds && (
        <MonthView
          calendar={buildMonthCalendar(result.month, result.items, today)}
          canPrev={result.month > bounds.min}
          canNext={result.month < bounds.max}
          isThisMonth={result.month === bounds.max}
          onMove={(delta) => moveTo(addMonthKey(result.month, delta))}
          onOpenDay={setOpenDay}
        />
      )}
      {result.status === 'ready' && (
        <DaySessionsSheet
          day={openDay}
          today={today}
          routineNames={result.routineNames}
          onClose={() => setOpenDay(null)}
        />
      )}
    </LoadingRegion>
  );
}

interface MonthViewProps {
  calendar: ReturnType<typeof buildMonthCalendar>;
  canPrev: boolean;
  canNext: boolean;
  isThisMonth: boolean;
  onMove: (delta: number) => void;
  onOpenDay: (day: CalendarDay) => void;
}

/** 달 이동, 달력, 월 요약 (T7 5.1절 #1~#3) */
function MonthView({ calendar, canPrev, canNext, isThisMonth, onMove, onOpenDay }: MonthViewProps) {
  const start = monthStartOf(calendar.month);
  const monthNumber = start.getMonth() + 1;
  const title = formatMonthTitle(start);

  return (
    <section aria-label={title} className="flex flex-col">
      <div className="flex items-center justify-between px-2 py-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={T.prevMonth}
          disabled={!canPrev}
          onClick={() => onMove(-1)}
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <h2 className="text-base font-semibold" aria-live="polite">
          {title}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={T.nextMonth}
          disabled={!canNext}
          onClick={() => onMove(1)}
        >
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
      <table className="w-full table-fixed border-collapse text-center tabular-nums">
        <thead>
          <tr className="text-xs text-muted-foreground">
            {T.weekdays.map((d) => (
              <th key={d} scope="col" className="py-1 font-normal">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {calendar.weeks.map((week, w) => (
            <tr key={w}>
              {week.map((day, i) => (
                <td key={day?.date ?? `empty-${w}-${i}`} className="p-0.5 align-top">
                  {day && <DayCell day={day} onOpen={onOpenDay} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p
        data-testid="calendar-month-summary"
        className="mt-2 border-t px-4 py-3 text-sm tabular-nums"
      >
        {calendar.sessionCount > 0
          ? T.monthSummary(monthNumber, calendar.sessionCount, formatVolume(calendar.volumeKg))
          : isThisMonth
            ? T.noSessionsThisMonth
            : T.noSessionsInMonth(monthNumber)}
      </p>
    </section>
  );
}

/** 날짜 칸. 운동한 날은 채운 원(같은 날 2개 이상이면 숫자), 오늘은 테두리, 미래는 흐리게 (T7 5.1절 #2) */
function DayCell({ day, onOpen }: { day: CalendarDay; onOpen: (day: CalendarDay) => void }) {
  const count = day.items.length;
  const label = T.dayLabel(format(parseLocalDate(day.date), 'M월 d일'), count);
  const body = (
    <>
      <span className="text-sm">{day.day}</span>
      <span aria-hidden="true" className="flex h-4 items-center justify-center">
        {count === 1 && <span className="size-2 rounded-full bg-primary" />}
        {count > 1 && (
          <span className="min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">
            {count}
          </span>
        )}
      </span>
    </>
  );
  const className = cn(
    'touch-target flex w-full flex-col items-center justify-center rounded-md py-1',
    day.isToday && 'border-2 border-primary',
    day.isFuture && 'text-muted-foreground opacity-50',
  );

  if (count === 0 || day.isFuture) {
    return (
      <div aria-label={label} className={className} data-date={day.date}>
        {body}
      </div>
    );
  }
  if (count === 1) {
    return (
      <Link
        to={`/history/sessions/${day.items[0]!.session.id}`}
        aria-label={label}
        className={cn(className, 'hover:bg-accent')}
        data-date={day.date}
      >
        {body}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup="dialog"
      onClick={() => onOpen(day)}
      className={cn(className, 'hover:bg-accent')}
      data-date={day.date}
    >
      {body}
    </button>
  );
}

interface DaySessionsSheetProps {
  day: CalendarDay | null;
  today: LocalDate;
  routineNames: ReadonlyMap<UUID, string>;
  onClose: () => void;
}

/** 세션이 2개 이상인 날의 세션 목록. 목록 보기와 같은 항목 모양 (T7 5.1절) */
function DaySessionsSheet({ day, today, routineNames, onClose }: DaySessionsSheetProps) {
  const now = parseLocalDate(today);
  return (
    <BottomSheet
      open={day !== null}
      onOpenChange={(open) => !open && onClose()}
      title={day ? T.daySessions(formatDate(day.date, now)) : ''}
    >
      <ul className="-mx-4 flex flex-col">
        {day?.items.map((item) => (
          <li key={item.session.id}>
            <SessionCard item={item} now={now} routineNames={routineNames} />
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}

function CalendarSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
