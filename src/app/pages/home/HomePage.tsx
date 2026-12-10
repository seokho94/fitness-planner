import { CircleCheckIcon, ChevronRightIcon, PlusIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatBodyKg, formatDate, formatMonthDay } from '@/domain/format';
import { formatRoutineSummary } from '@/domain/routineFormat';
import type { LocalDate } from '@/domain/types';
import { judgeWeek } from '@/domain/weekStatus';
import { useHomeToday, type TodayBlock } from '@/state/useHomeToday';
import { useInProgressSession } from '@/state/useInProgressSession';
import { useLatestBodyMeasurement } from '@/state/useLatestBodyMeasurement';
import { useWeekCompletions } from '@/state/useWeekCompletions';
import { useWeeklyPlan } from '@/state/useWeeklyPlan';
import { BusyButton, EmptyState, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { InProgressBanner } from '../../session/InProgressBanner';
import { SESSION_TEXTS } from '../../session/sessionTexts';
import { useStartSession } from '../../session/useSessionConflict';
import { DayStatusIcon } from '../routines/DayStatusIcon';
import { DAY_SHORT_NAMES, DAY_STATUS_LABELS, formatWeekSummary } from '../routines/weeklyPlanTexts';
import { HOME_TEXTS as T } from './homeTexts';
import { useToday } from './useToday';

const PLAN_PATH = '/routines/plan';

/**
 * S-01 홈 `/` (T5 6장). 위에서부터 ① 진행 중 세션 배너, ② 오늘 블록, ③ 이번 주, ④ 최근 체중.
 * 화면 상태는 상태 A(진행 중 세션) 여부 × 블록 ② 판정(B·C·C'·D)이다(T5 6.2절).
 */
export function HomePage() {
  const today = useToday();
  const { result: inProgress, retry: retryInProgress } = useInProgressSession();
  const { result: todayResult, retry: retryToday } = useHomeToday(today);

  return (
    <>
      <PageHeader title={T.title(formatDate(today))} />
      <div data-screen="S-01" className="flex flex-col gap-4 px-4 py-4">
        <InProgressBanner result={inProgress} onRetry={retryInProgress} />
        <section aria-label={T.todayRegion} className="rounded-lg border p-4">
          {/* 진행 중 세션과 오늘 판정이 모두 끝나기 전에는 시작 버튼을 그리지 않는다(T5 6.6절) */}
          <LoadingRegion
            loading={inProgress.status === 'loading' || todayResult.status === 'loading'}
            skeleton={<TodaySkeleton />}
          >
            {todayResult.status === 'error' && (
              <EmptyState
                variant="error"
                className="py-6"
                action={{ label: RETRY_LABEL, onClick: retryToday }}
              />
            )}
            {todayResult.status === 'ready' && inProgress.status !== 'loading' && (
              <TodayContent
                block={todayResult.block}
                // 진행 중 세션이 있거나 조회에 실패했으면 시작을 막는다(T5 6.3.2절, T6 4.7.5절).
                startBlocked={inProgress.status !== 'none'}
                showBlockedReason={inProgress.status === 'ready'}
              />
            )}
          </LoadingRegion>
        </section>
        <ThisWeek today={today} />
        <LatestBody />
      </div>
    </>
  );
}

interface TodayContentProps {
  block: TodayBlock;
  startBlocked: boolean;
  showBlockedReason: boolean;
}

/** 블록 ② 상태 B·C·C'·D (T5 6.3절) */
function TodayContent({ block, startBlocked, showBlockedReason }: TodayContentProps) {
  const navigate = useNavigate();
  const { start, busy, conflictDialog } = useStartSession();
  const reasonId = useId();
  const blockedReasonId = startBlocked && showBlockedReason ? reasonId : undefined;

  const emptyStart = (
    <BusyButton
      type="button"
      variant="outline"
      busy={busy}
      disabled={startBlocked}
      aria-describedby={blockedReasonId}
      onClick={() => void start(null)}
    >
      {SESSION_TEXTS.startEmpty}
    </BusyButton>
  );
  const blockedReason = blockedReasonId && (
    <p id={blockedReasonId} className="text-sm text-muted-foreground">
      {SESSION_TEXTS.startBlocked}
    </p>
  );

  let body: ReactNode;
  if (block.kind === 'routine') {
    body = (
      <RoutineToday
        block={block}
        busy={busy}
        startBlocked={startBlocked}
        blockedReasonId={blockedReasonId}
        onStart={() => void start(block.routine.id)}
        emptyStart={emptyStart}
      />
    );
  } else if (block.kind === 'noRoutine') {
    body = (
      <>
        <EmptyState className="py-4" title={T.noRoutineTitle} description={T.noRoutineDescription} />
        {/* Primary는 화면에 하나다. 상태 A에서는 `이어하기`가 Primary라 일반 버튼으로 낮춘다(T5 6.3.2절) */}
        <Button
          type="button"
          size="lg"
          variant={startBlocked ? 'outline' : 'default'}
          className="w-full"
          onClick={() => void navigate('/routines/new')}
        >
          {T.createRoutine}
        </Button>
        {emptyStart}
      </>
    );
  } else {
    const rest = block.kind === 'rest';
    const description = rest
      ? block.next && T.next(formatDate(block.next.date), block.next.routineName)
      : T.unplannedDescription;
    body = (
      <>
        <EmptyState
          className="py-4"
          title={rest ? T.restTitle : T.unplannedTitle}
          description={description ?? undefined}
        />
        <Button type="button" variant="outline" onClick={() => void navigate(PLAN_PATH)}>
          {T.viewPlan}
        </Button>
        {emptyStart}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {body}
      {blockedReason}
      {conflictDialog}
    </div>
  );
}

interface RoutineTodayProps {
  block: Extract<TodayBlock, { kind: 'routine' }>;
  busy: boolean;
  startBlocked: boolean;
  blockedReasonId: string | undefined;
  onStart: () => void;
  emptyStart: ReactNode;
}

/** 상태 B와 변형(오늘 이미 완료, 운동 0개 루틴) (T5 6.3.1절) */
function RoutineToday({
  block,
  busy,
  startBlocked,
  blockedReasonId,
  onStart,
  emptyStart,
}: RoutineTodayProps) {
  const navigate = useNavigate();
  const emptyId = useId();
  const { routine, exerciseCount, setCount, exerciseNames, completedToday } = block;
  const noExercises = exerciseCount === 0;
  const editPath = `/routines/${routine.id}/edit`;

  return (
    <>
      <h2 className="text-sm font-semibold text-muted-foreground">{T.todayRoutine}</h2>
      <button
        type="button"
        onClick={() => void navigate(editPath)}
        className="flex flex-col gap-1 rounded-md text-left"
      >
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="text-base font-semibold">{routine.name}</span>
          <span className="text-sm text-muted-foreground">
            ({formatRoutineSummary(exerciseCount, setCount)})
          </span>
          {completedToday && (
            <span className="flex items-center gap-1 text-sm text-primary">
              <CircleCheckIcon aria-hidden="true" className="size-4" />
              {T.completedToday}
            </span>
          )}
        </span>
        {!noExercises && (
          <span className="truncate text-sm text-muted-foreground">
            {T.preview(exerciseNames)}
          </span>
        )}
        <span className="sr-only">, {T.editRoutineHint}</span>
      </button>
      {noExercises && (
        <p id={emptyId} className="text-sm text-muted-foreground">
          {T.noExercises}
        </p>
      )}
      <BusyButton
        type="button"
        size="lg"
        // 오늘 이미 완료했으면 Primary를 낮춘다(T5 6.3.1절 B 변형)
        variant={completedToday ? 'outline' : 'default'}
        className="w-full"
        busy={busy}
        disabled={startBlocked || noExercises}
        aria-describedby={blockedReasonId ?? (noExercises ? emptyId : undefined)}
        onClick={onStart}
      >
        {completedToday ? T.startAgain : T.start}
      </BusyButton>
      {emptyStart}
      {noExercises && (
        <Button
          type="button"
          variant="ghost"
          className="self-start px-0"
          onClick={() => void navigate(editPath)}
        >
          {T.editRoutine}
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      )}
    </>
  );
}

/**
 * 블록 ③ 이번 주 (T5 6.1절, 7.2절). 완료 요약 `2/4 완료`와 월~일 요일 상태 줄, `주간 계획 보기`.
 * 배정이 없으면 `운동 N회`이고 요일 줄은 운동한 적이 있을 때만 보인다.
 */
function ThisWeek({ today }: { today: LocalDate }) {
  const navigate = useNavigate();
  const { result: plan, retry: retryPlan } = useWeeklyPlan();
  const { result: completions, retry: retryCompletions } = useWeekCompletions(today);
  const loading = plan.status === 'loading' || completions.status === 'loading';
  const failed = plan.status === 'error' || completions.status === 'error';
  const progress =
    plan.status === 'ready' && completions.status === 'ready'
      ? judgeWeek(
          today,
          today,
          plan.plans.map((p) => p.dayOfWeek),
          completions.dates,
        )
      : null;
  const showDays = progress !== null && (progress.assignedCount > 0 || progress.sessionCount > 0);

  return (
    <section
      aria-labelledby="home-week-title"
      className="flex flex-col gap-2 rounded-lg border p-4"
    >
      <div className="flex items-baseline gap-3">
        <h2 id="home-week-title" className="text-sm font-semibold text-muted-foreground">
          {T.week}
        </h2>
        {progress && (
          <p className="text-base font-semibold tabular-nums">{formatWeekSummary(progress)}</p>
        )}
      </div>
      <LoadingRegion loading={loading} skeleton={<Skeleton className="h-10 w-full" />}>
        {failed && (
          <EmptyState
            variant="error"
            className="py-4"
            action={{
              label: RETRY_LABEL,
              onClick: () => {
                retryPlan();
                retryCompletions();
              },
            }}
          />
        )}
        {showDays && (
          <ol aria-label={T.weekDays} className="grid grid-cols-7 text-center">
            {progress.days.map((day) => {
              const isToday = day.date === today;
              return (
                <li
                  key={day.date}
                  aria-current={isToday ? 'date' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-1 py-1 text-sm',
                    isToday && 'font-bold',
                  )}
                >
                  <span>{DAY_SHORT_NAMES[day.dayOfWeek]}</span>
                  <DayStatusIcon status={day.status} />
                  <span
                    className={cn(
                      'text-xs',
                      day.status === 'rest' ? 'sr-only' : 'text-muted-foreground',
                    )}
                  >
                    {DAY_STATUS_LABELS[day.status]}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </LoadingRegion>
      <Button
        type="button"
        variant="ghost"
        className="self-start px-0"
        onClick={() => void navigate(PLAN_PATH)}
      >
        {T.viewPlan}
        <ChevronRightIcon aria-hidden="true" />
      </Button>
    </section>
  );
}

/** 블록 ④ 최근 체중 (T5 6.3.1절 #4) */
function LatestBody() {
  const navigate = useNavigate();
  const { result, retry } = useLatestBodyMeasurement();
  return (
    <section
      aria-labelledby="home-body-title"
      className="flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id="home-body-title" className="text-sm font-semibold text-muted-foreground">
        {T.body}
      </h2>
      <LoadingRegion
        loading={result.status === 'loading'}
        skeleton={<Skeleton className="h-5 w-32" />}
      >
        {result.status === 'error' && (
          <EmptyState
            variant="error"
            className="py-4"
            action={{ label: RETRY_LABEL, onClick: retry }}
          />
        )}
        {result.status === 'ready' && (
          <p className="text-base tabular-nums">
            {result.measurement
              ? T.bodyValue(
                  formatBodyKg(result.measurement.weightKg),
                  formatMonthDay(result.measurement.measuredOn),
                )
              : T.noBody}
          </p>
        )}
      </LoadingRegion>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => void navigate('/body/new?from=home')}
      >
        <PlusIcon aria-hidden="true" />
        {T.addBody}
      </Button>
    </section>
  );
}

function TodaySkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-9 w-36" />
    </div>
  );
}
