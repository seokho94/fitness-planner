import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DISPLAY_DAY_ORDER, toLocalDate, weekDatesOf, weekStartOf } from '@/domain/date';
import { RoutineNotFoundError } from '@/domain/errors';
import { formatDateRange, formatShortDate } from '@/domain/format';
import type { DayOfWeek, LocalDate, UUID, WeeklyPlan } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import { useWeeklyPlan, type RoutineOption } from '@/state/useWeeklyPlan';
import {
  EmptyState,
  LoadingRegion,
  notify,
  notifySaveFailure,
  RETRY_LABEL,
  SAVE_FAILURE_MESSAGES,
} from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { useOverlay } from '../../navigation/overlayStack';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { AssignSheet } from './AssignSheet';
import { resolveWeek, shiftWeek, WEEK_PARAM } from './weekParam';
import { DAY_SHORT_NAMES, WEEKLY_PLAN_TEXTS as T } from './weeklyPlanTexts';

/**
 * S-07 주간 계획 `/routines/plan?week=` (T5 5장, F-RT-04).
 * 월요일부터 7일을 보여 주고, 요일을 누르면 배정 시트를 연다. 배정은 매주 같다(T5 5.1절).
 * 완료 현황(F-RT-05, T5 7.2절)은 아직 그리지 않는다.
 */
export function WeeklyPlanPage() {
  const onBack = useHeaderBack();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { result, retry } = useWeeklyPlan();
  const today = new Date();
  const todayDate = toLocalDate(today);
  const { monday, replaceWith } = resolveWeek(searchParams.get(WEEK_PARAM), today);
  const isThisWeek = monday === weekStartOf(today);

  // 잘못된 `?week`는 고쳐서 replace한다(T5 5.2절).
  useEffect(() => {
    if (replaceWith === undefined) return;
    const next = new URLSearchParams(searchParams);
    if (replaceWith === null) next.delete(WEEK_PARAM);
    else next.set(WEEK_PARAM, replaceWith);
    void navigate({ search: searchString(next) }, { replace: true });
  }, [replaceWith, searchParams, navigate]);

  const goToWeek = (week: LocalDate | null) => {
    const next = new URLSearchParams(searchParams);
    if (week === null) next.delete(WEEK_PARAM);
    else next.set(WEEK_PARAM, week);
    void navigate({ search: searchString(next) });
  };

  const dates = weekDatesOf(monday);

  return (
    <section data-screen="S-07" className="flex flex-col">
      <PageHeader
        title={T.title}
        onBack={onBack}
        actions={
          !isThisWeek && (
            <Button type="button" variant="ghost" size="sm" onClick={() => goToWeek(null)}>
              {T.toThisWeek}
            </Button>
          )
        }
      />
      <div className="flex items-center justify-between gap-2 px-2 py-2">
        <button
          type="button"
          aria-label={T.prevWeek}
          onClick={() => goToWeek(shiftWeek(monday, -1))}
          className="flex touch-target items-center justify-center rounded-md"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-6" />
        </button>
        <h2 className="text-base font-semibold tabular-nums">
          {formatDateRange(dates[0], dates[6], today)}
        </h2>
        <button
          type="button"
          aria-label={T.nextWeek}
          onClick={() => goToWeek(shiftWeek(monday, 1))}
          className="flex touch-target items-center justify-center rounded-md"
        >
          <ChevronRightIcon aria-hidden="true" className="size-6" />
        </button>
      </div>
      <LoadingRegion loading={result.status === 'loading'} skeleton={<RowsSkeleton />}>
        {result.status === 'error' && (
          <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />
        )}
        {result.status === 'ready' &&
          (result.routines.length === 0 ? (
            <EmptyState
              title={T.noRoutines}
              action={{ label: T.createRoutine, onClick: () => void navigate('/routines/new') }}
            />
          ) : (
            <WeekBoard
              dates={dates}
              todayDate={todayDate}
              routines={result.routines}
              plans={result.plans}
              onRoutinesChanged={retry}
            />
          ))}
      </LoadingRegion>
    </section>
  );
}

function searchString(params: URLSearchParams): string {
  const text = params.toString();
  return text ? `?${text}` : '';
}

interface WeekBoardProps {
  /** 월요일부터 7일 */
  dates: LocalDate[];
  todayDate: LocalDate;
  routines: RoutineOption[];
  plans: WeeklyPlan[];
  onRoutinesChanged: () => void;
}

/** 요일 행 7개와 배정 시트 (T5 5.3·5.4절) */
function WeekBoard({ dates, todayDate, routines, plans, onRoutinesChanged }: WeekBoardProps) {
  const navigate = useNavigate();
  const assignment = useAssignment(onRoutinesChanged);
  const { sheetDay } = assignment;
  const names = new Map(routines.map(({ routine }) => [routine.id, routine.name]));
  const planOf = (day: DayOfWeek) => plans.find((p) => p.dayOfWeek === day);
  const sheetPlan = sheetDay === null ? undefined : planOf(sheetDay);

  return (
    <>
      {plans.length === 0 && <p className="px-4 pb-2 text-sm text-muted-foreground">{T.noPlans}</p>}
      <ul aria-label="요일 목록" className="divide-y border-y">
        {DISPLAY_DAY_ORDER.map((day, index) => {
          const date = dates[index];
          const plan = planOf(day);
          const routineName = plan && names.get(plan.routineId);
          const isToday = date === todayDate;
          return (
            <li key={day}>
              <button
                type="button"
                aria-current={isToday ? 'date' : undefined}
                onClick={() => assignment.open(day)}
                className={cn(
                  'flex h-14 w-full items-center gap-3 px-4 text-left',
                  isToday && 'font-bold',
                )}
              >
                <span className="w-5 shrink-0">{DAY_SHORT_NAMES[day]}</span>
                <span className="w-12 shrink-0 text-sm text-muted-foreground tabular-nums">
                  {formatShortDate(date)}
                </span>
                <span
                  className={cn('min-w-0 flex-1 truncate', !routineName && 'text-muted-foreground')}
                >
                  {routineName ?? T.rest}
                </span>
                {!routineName && (
                  <span className="shrink-0 text-sm font-normal text-muted-foreground">
                    {T.unassigned}
                  </span>
                )}
                {isToday && <span className="shrink-0 text-sm text-primary">{T.today}</span>}
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-muted-foreground"
                />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="px-4 py-3 text-center text-sm text-muted-foreground">{T.hint}</p>
      <AssignSheet
        dayOfWeek={sheetDay}
        routines={routines}
        currentRoutineId={sheetPlan?.routineId ?? null}
        busy={assignment.busy}
        error={assignment.error}
        onClose={assignment.close}
        onChoose={(routineId) => {
          if (sheetDay === null) return;
          // 현재 선택을 다시 누르면 저장 없이 닫는다(T5 5.4절).
          if (routineId === (sheetPlan?.routineId ?? null)) assignment.close();
          else void assignment.choose(sheetDay, routineId, names.get(routineId ?? ''));
        }}
        onEditRoutine={(routineId) => {
          assignment.close();
          void navigate(`/routines/${routineId}/edit`);
        }}
      />
    </>
  );
}

/**
 * 배정 시트 상태와 저장·실행 취소 (T5 5.1·5.4~5.6절).
 * 저장이 끝나면 시트를 닫고 `실행 취소` 토스트를 띄운다. 실패하면 시트를 연 채로 오류를 보인다.
 */
function useAssignment(onRoutinesChanged: () => void) {
  const { weeklyPlans } = useRepositories();
  const [sheetDay, setSheetDay] = useState<DayOfWeek | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const open = (day: DayOfWeek) => {
    setError(undefined);
    setSheetDay(day);
  };
  const close = () => {
    if (busy) return;
    setSheetDay(null);
    setError(undefined);
  };
  // ESC·Android 뒤로로 시트를 닫는다(IA 2.4절).
  useOverlay(sheetDay !== null, close);

  const undoFailed = (retryUndo: () => Promise<void>) => (cause: unknown) => {
    console.error(cause);
    if (cause instanceof RoutineNotFoundError) notify.error(cause.message);
    else notify.error(T.undoFailed, { action: { label: RETRY_LABEL, onClick: retryUndo } });
  };

  /** 휴식일 지정 되돌리기: 지운 레코드를 그대로 되살린다 */
  const undoRest = async (deleted: WeeklyPlan): Promise<void> => {
    if (deleted.deletedAt === null) return;
    try {
      const restored = await weeklyPlans.restore(deleted.id, deleted.deletedAt);
      if (!restored) notify.info(T.alreadyChanged);
    } catch (cause) {
      undoFailed(() => undoRest(deleted))(cause);
    }
  };

  /** 새 배정·변경 되돌리기. 그 사이 요일이 다시 바뀌었으면 되돌리지 않는다(T5 5.6절) */
  const undoAssign = async (saved: WeeklyPlan, previous: WeeklyPlan | undefined): Promise<void> => {
    try {
      const current = await weeklyPlans.getForDay(saved.dayOfWeek);
      if (current?.id !== saved.id || current.routineId !== saved.routineId) {
        notify.info(T.alreadyChanged);
        return;
      }
      if (previous) await weeklyPlans.assign(saved.dayOfWeek, previous.routineId);
      else await weeklyPlans.unassign(saved.dayOfWeek);
    } catch (cause) {
      undoFailed(() => undoAssign(saved, previous))(cause);
    }
  };

  const choose = async (
    day: DayOfWeek,
    routineId: UUID | null,
    routineName = '',
  ): Promise<void> => {
    setBusy(true);
    setError(undefined);
    try {
      if (routineId === null) {
        const deleted = await weeklyPlans.unassign(day);
        setSheetDay(null);
        if (deleted) notify.undoable(T.rested(day), () => undoRest(deleted));
      } else {
        const previous = await weeklyPlans.getForDay(day);
        const saved = await weeklyPlans.assign(day, routineId);
        setSheetDay(null);
        notify.undoable(T.assigned(day, routineName), () => undoAssign(saved, previous));
      }
    } catch (cause) {
      if (cause instanceof RoutineNotFoundError) {
        console.error(cause);
        setError(T.routineDeleted);
        onRoutinesChanged();
      } else {
        setError(SAVE_FAILURE_MESSAGES.generic);
        notifySaveFailure(cause, { onRetry: () => choose(day, routineId, routineName) });
      }
    } finally {
      setBusy(false);
    }
  };

  return { sheetDay, busy, error, open, close, choose };
}

function RowsSkeleton() {
  return (
    <ul className="divide-y border-y">
      {DISPLAY_DAY_ORDER.map((day) => (
        <li key={day} className="flex h-14 items-center gap-3 px-4">
          <Skeleton className="h-4 w-5" />
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-4 flex-1" />
        </li>
      ))}
    </ul>
  );
}
