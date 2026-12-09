import { ChevronRightIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { sessionSummary, type SessionSummary } from '@/domain/calc';
import { sessionLocalDate } from '@/domain/date';
import type { TrackingType } from '@/domain/enums';
import {
  formatDate,
  formatDuration,
  formatMonthDay,
  formatReps,
  formatRpe,
  formatSetCount,
  formatSetSummary,
  formatTime,
  formatTimer,
  formatVolume,
} from '@/domain/format';
import type { Exercise, UUID, WorkoutSession, WorkoutSet } from '@/domain/types';
import { useSessionDetail } from '@/state/useSessionDetail';
import { EmptyState, LoadingRegion, notify, RETRY_LABEL } from '@/ui/components/common';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { PageHeader } from '../../layout/PageHeader';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { HISTORY_TEXTS as T } from './historyTexts';

/**
 * S-12 세션 상세 `/history/sessions/:sessionId`의 보기 모드 (T6 3.4절).
 * 살아 있는 `COMPLETED` 세션만 보여 주고, 삭제됐거나 없으면 `/history`, 진행 중이면 `/workout`으로 대체 이동한다.
 */
export function SessionDetailPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const { result, retry } = useSessionDetail(sessionId);
  const session = result.status === 'ready' ? result.detail.session : null;
  const missing = result.status === 'missing';
  const inProgress = session?.status === 'IN_PROGRESS';

  useEffect(() => {
    if (missing) {
      notify.info(T.notFound);
      void navigate('/history', { replace: true });
    } else if (inProgress) {
      void navigate('/workout', { replace: true });
    }
  }, [missing, inProgress, navigate]);

  const title = session ? formatDate(sessionLocalDate(session)) : T.detailTitle;
  return (
    <>
      <PageHeader title={title} onBack={onBack} />
      <section data-screen="S-12" className="flex flex-col gap-4 px-4 py-4">
        <LoadingRegion loading={result.status === 'loading'} skeleton={<DetailSkeleton />}>
          {result.status === 'error' && (
            <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />
          )}
          {result.status === 'ready' && session?.status === 'COMPLETED' && (
            <SessionView
              session={session}
              sets={result.detail.sets}
              exercises={result.detail.exercises}
              routineName={result.routineName}
            />
          )}
        </LoadingRegion>
      </section>
    </>
  );
}

interface SessionViewProps {
  session: WorkoutSession;
  sets: WorkoutSet[];
  exercises: Exercise[];
  routineName: string | null;
}

interface ExerciseBlock {
  exerciseId: UUID;
  exerciseOrder: number;
  exercise: Exercise | undefined;
  sets: WorkoutSet[];
}

/** 세트를 `exerciseOrder` 순 운동 블록으로 묶는다. `sets`는 이미 `exerciseOrder`, `setOrder` 순이다 */
function toBlocks(sets: readonly WorkoutSet[], exercises: readonly Exercise[]): ExerciseBlock[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const blocks: ExerciseBlock[] = [];
  for (const set of sets) {
    let block = blocks.find((b) => b.exerciseId === set.exerciseId);
    if (!block) {
      block = {
        exerciseId: set.exerciseId,
        exerciseOrder: set.exerciseOrder,
        exercise: byId.get(set.exerciseId),
        sets: [],
      };
      blocks.push(block);
    }
    block.sets.push(set);
  }
  return blocks;
}

/** `19:00 ~ 19:52`. 종료가 다른 날이면 종료 쪽에 날짜를 붙인다(`23:40 ~ 10월 1일 00:50`) */
function timeRange(session: WorkoutSession): string {
  const start = formatTime(session.startedAt);
  if (session.endedAt === null) return start;
  const end = formatTime(session.endedAt);
  const sameDay = new Date(session.startedAt).toDateString() === new Date(session.endedAt).toDateString();
  return `${start} ~ ${sameDay ? end : `${formatMonthDay(session.endedAt)} ${end}`}`;
}

function SessionView({ session, sets, exercises, routineName }: SessionViewProps) {
  const lookup = new Map(exercises.map((e) => [e.id, e]));
  const summary = sessionSummary(session, sets, lookup);
  const blocks = toBlocks(sets, exercises);
  const rows: Array<[string, string]> = [[T.sessionDuration, formatDuration(summary.sessionDurationSec)]];
  if (summary.weightRepsSetCount > 0) rows.push([T.volume, formatVolume(summary.volumeKg)]);
  if (summary.repsOnlySetCount > 0) rows.push([T.totalReps, formatReps(summary.totalReps)]);
  if (summary.durationSetCount > 0) rows.push([T.totalDuration, formatTimer(summary.totalDurationSec)]);
  rows.push([T.setCount, formatSetCount(summary.setCount)]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold break-words">{routineName ?? T.emptySession}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">{timeRange(session)}</p>
      </div>
      <dl aria-label={T.summaryRegion} className="flex flex-col gap-1 rounded-lg border p-4">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {blocks.map((block) => (
        <ExerciseBlockView key={block.exerciseId} block={block} session={session} />
      ))}
    </>
  );
}

/** 운동 블록: 헤더(누르면 S-03), 세트 행, 유형별 끝 줄 (T6 3.4절 #4~#8) */
function ExerciseBlockView({ block, session }: { block: ExerciseBlock; session: WorkoutSession }) {
  const navigate = useNavigate();
  const { exercise } = block;
  const name = exercise?.name ?? T.unknownExercise;
  const trackingType = exercise?.trackingType;
  const summary = trackingType
    ? sessionSummary(session, block.sets, new Map([[block.exerciseId, exercise]]))
    : null;
  let normalIndex = 0;

  const heading = (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
      <span className="font-semibold break-words">
        {block.exerciseOrder + 1}. {name}
      </span>
      {exercise?.deletedAt && (
        <span className="rounded-sm border px-1.5 text-xs text-muted-foreground">
          {T.deletedExercise}
        </span>
      )}
    </span>
  );

  return (
    <section aria-label={name} className="flex flex-col gap-2 rounded-lg border p-4">
      <h3>
        {exercise ? (
          <button
            type="button"
            onClick={() => void navigate(`/exercises/${block.exerciseId}`)}
            className="flex w-full items-center gap-2 rounded-md text-left"
          >
            {heading}
            <span className="sr-only">, {T.exerciseHint}</span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </button>
        ) : (
          heading
        )}
      </h3>
      <ol className="flex flex-col gap-1">
        {block.sets.map((set) => {
          const warmup = set.setType !== 'NORMAL';
          const mark = warmup ? T.warmupMark : String(++normalIndex);
          const value = trackingType ? setText(set, trackingType) : null;
          return (
            <li
              key={set.id}
              aria-label={[
                warmup ? `${T.warmupMark}세트` : `${mark}세트`,
                value?.label,
                set.rpe !== null ? formatRpe(set.rpe) : null,
                warmup ? T.warmupExcluded : null,
              ]
                .filter(Boolean)
                .join(' ')}
              className="flex items-center gap-3 tabular-nums"
            >
              <span className="w-6 text-sm text-muted-foreground">{mark}</span>
              <span className="flex-1">{value?.text ?? '–'}</span>
              {set.rpe !== null && (
                <span className="text-sm text-muted-foreground">{formatRpe(set.rpe)}</span>
              )}
              {warmup && <span className="text-sm text-muted-foreground">{T.warmupExcluded}</span>}
            </li>
          );
        })}
      </ol>
      {summary && trackingType && (
        <p className="text-sm text-muted-foreground tabular-nums">{blockTotal(summary, trackingType)}</p>
      )}
    </section>
  );
}

/** 세트 행 글자와 단위를 풀어 읽는 접근성 이름 (T6 3.4절 #5·#7·#8, 4.5.3절) */
function setText(set: WorkoutSet, trackingType: TrackingType): { text: string; label: string } {
  switch (trackingType) {
    case 'WEIGHT_REPS': {
      const text = formatSetSummary(set.weight, set.reps);
      return { text, label: text.replace(' kg ×', '킬로그램') };
    }
    case 'REPS_ONLY': {
      const text = formatReps(set.reps);
      return { text, label: text };
    }
    case 'DURATION': {
      const text = formatTimer(set.durationSec);
      return { text, label: spokenDuration(set.durationSec ?? 0) };
    }
  }
}

/** `1분 30초`, `45초` */
function spokenDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [h > 0 && `${h}시간`, m > 0 && `${m}분`, (s > 0 || sec === 0) && `${s}초`];
  return parts.filter(Boolean).join(' ');
}

/** 운동별 끝 줄: 유형별 대표 값 (T6 3.4절 #6, 3.3절 #7과 같은 값) */
function blockTotal(summary: SessionSummary, trackingType: TrackingType): string {
  switch (trackingType) {
    case 'WEIGHT_REPS':
      return `${T.volume} ${formatVolume(summary.volumeKg)}`;
    case 'REPS_ONLY':
      return `${T.totalReps} ${formatReps(summary.totalReps)}`;
    case 'DURATION':
      return `${T.totalDuration} ${formatTimer(summary.totalDurationSec)}`;
  }
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="flex flex-col gap-2 rounded-lg border p-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-full" />
        ))}
      </div>
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}
