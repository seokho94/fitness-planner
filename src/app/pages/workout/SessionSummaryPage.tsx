import { ChevronRightIcon } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { SessionDetail } from '@/data/repositories/sessionRepository';
import { sessionSummary, type ExerciseLookup, type SessionSummary } from '@/domain/calc';
import {
  formatDate,
  formatDuration,
  formatReps,
  formatSetCount,
  formatTime,
  formatTimer,
  formatVolume,
} from '@/domain/format';
import type { Exercise } from '@/domain/types';
import { useSessionSummary } from '@/state/useSessionSummary';
import { EmptyState, LoadingRegion, RETRY_LABEL } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { PageHeader } from '../../layout/PageHeader';
import { useOwnScreen } from '../../navigation/screenHandle';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { SUMMARY_TEXTS, WORKOUT_TEXTS } from './workoutTexts';

/**
 * S-10 세션 요약 `/workout/summary/:sessionId` (T6 3.3절, 4.6절). 살아 있는 `COMPLETED` 세션만 보이고,
 * 아니면 `/history`로 대체 이동한다. 뒤로·`완료`는 홈으로 replace.
 */
export function SessionSummaryPage() {
  const { sessionId = '' } = useParams();
  const { result, retry } = useSessionSummary(sessionId);
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const title = useOwnScreen()?.handle.title ?? '';

  const redirected = useRef(false);
  useEffect(() => {
    if (result.status !== 'unavailable' || redirected.current) return;
    redirected.current = true;
    void navigate('/history', { replace: true });
  }, [result.status, navigate]);

  return (
    <>
      <PageHeader title={title} onBack={onBack} />
      <section data-screen="S-10" className="flex flex-col gap-4 px-4 py-4">
        <LoadingRegion
          loading={result.status === 'loading' || result.status === 'unavailable'}
          skeleton={<SummarySkeleton />}
        >
          {result.status === 'error' ? (
            <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />
          ) : result.status === 'ready' ? (
            <SummaryContent detail={result.detail} routineName={result.routineName} />
          ) : null}
        </LoadingRegion>
        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={() => void navigate('/', { replace: true })}
        >
          {SUMMARY_TEXTS.done}
        </Button>
      </section>
    </>
  );
}

function SummaryContent({
  detail,
  routineName,
}: {
  detail: SessionDetail;
  routineName: string | null;
}) {
  const { session, sets, exercises } = detail;
  const lookup: ExerciseLookup = useMemo(
    () => new Map(exercises.map((exercise) => [exercise.id, exercise])),
    [exercises],
  );
  const total = useMemo(() => sessionSummary(session, sets, lookup), [session, sets, lookup]);
  const byExercise = useMemo(
    () =>
      exercises
        .map((exercise) => ({
          exercise,
          summary: sessionSummary(
            session,
            sets.filter((set) => set.exerciseId === exercise.id),
            lookup,
          ),
        }))
        .filter(({ summary }) => summary.setCount > 0),
    [session, sets, exercises, lookup],
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{routineName ?? WORKOUT_TEXTS.emptySessionTitle}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {formatDate(session.startedAt)} {formatTime(session.startedAt)} ~{' '}
          {session.endedAt && formatTime(session.endedAt)}
        </p>
      </div>

      <dl aria-label={SUMMARY_TEXTS.metrics} className="flex flex-col divide-y rounded-lg border">
        <Metric
          label={SUMMARY_TEXTS.sessionDuration}
          value={formatDuration(total.sessionDurationSec)}
        />
        {total.weightRepsSetCount > 0 && (
          <Metric label={SUMMARY_TEXTS.volume} value={formatVolume(total.volumeKg)} />
        )}
        {total.repsOnlySetCount > 0 && (
          <Metric label={SUMMARY_TEXTS.totalReps} value={formatReps(total.totalReps)} />
        )}
        {total.durationSetCount > 0 && (
          <Metric label={SUMMARY_TEXTS.totalDuration} value={formatTimer(total.totalDurationSec)} />
        )}
        <Metric label={SUMMARY_TEXTS.setCount} value={formatSetCount(total.setCount)} />
      </dl>

      {byExercise.length > 0 && (
        <section aria-labelledby="summary-by-exercise" className="flex flex-col gap-2">
          <h2 id="summary-by-exercise" className="text-sm font-semibold text-muted-foreground">
            {SUMMARY_TEXTS.byExercise}
          </h2>
          <ul className="flex flex-col divide-y rounded-lg border">
            {byExercise.map(({ exercise, summary }) => (
              <li key={exercise.id}>
                <Link
                  to={`/exercises/${exercise.id}`}
                  className="flex min-h-12 items-center gap-3 px-4 py-2"
                >
                  <span className="flex-1 truncate">{exercise.name}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {formatSetCount(summary.setCount)}
                  </span>
                  <span className="text-sm tabular-nums">{representative(exercise, summary)}</span>
                  <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** 운동별 줄의 유형별 대표 값 (T6 3.3절 #7) */
function representative(exercise: Exercise, summary: SessionSummary): string {
  switch (exercise.trackingType) {
    case 'WEIGHT_REPS':
      return formatVolume(summary.volumeKg);
    case 'REPS_ONLY':
      return formatReps(summary.totalReps);
    case 'DURATION':
      return formatTimer(summary.totalDurationSec);
  }
}

function SummarySkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
