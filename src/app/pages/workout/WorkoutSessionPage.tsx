import {
  CircleAlertIcon,
  DumbbellIcon,
  EllipsisVerticalIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { formatTimer } from '@/domain/format';
import { withObjectParticle } from '@/domain/routineFormat';
import type { IsoDateTime, UUID, WorkoutSession, WorkoutSet } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import { useRestTimerStore } from '@/state/restTimerStore';
import { useWorkoutSession, type ExerciseBlock } from '@/state/useWorkoutSession';
import {
  ConfirmDialog,
  EmptyState,
  LoadingRegion,
  notify,
  notifySaveFailure,
  RETRY_LABEL,
} from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/components/ui/dropdown-menu';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { PageHeader } from '../../layout/PageHeader';
import { useOwnScreen } from '../../navigation/screenHandle';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { handleSessionConflict } from '../../session/conflictRegistry';
import type { ExercisePickerContext } from '../PlaceholderPage';
import { ExerciseBlockCard } from './ExerciseBlockCard';
import { RestIndicator, RestTimerSheet } from './RestTimerSheet';
import { useRestTimer } from './useRestTimer';
import { FINISH_TEXTS, MAX_EXERCISES_PER_SESSION, WORKOUT_TEXTS } from './workoutTexts';

const PICKER_PATH = '/workout/exercises';

/**
 * S-08 운동 세션 `/workout` (T6 3.1절, 4.1~4.3절). 진행 중 세션이 없으면 홈으로 보낸다.
 * 모든 변경은 그 자리에서 저장하고 화면은 DB 값을 따른다(T6 2.2절).
 */
export function WorkoutSessionPage() {
  const { sessions, sets, exercises } = useRepositories();
  const { result, retry } = useWorkoutSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const onBack = useHeaderBack();
  const defaultTitle = useOwnScreen()?.handle.title ?? '';
  const [failedSetIds, setFailedSetIds] = useState<ReadonlySet<UUID>>(new Set());
  const scrollTarget = useRef<UUID | null>(null);
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // 진행 중 세션이 없으면 홈으로 대체 이동한다(T6 3.1절).
  const redirected = useRef(false);
  const leaving = useRef(false);
  useEffect(() => {
    if (result.status !== 'none' || redirected.current || leaving.current) return;
    redirected.current = true;
    notify.info(WORKOUT_TEXTS.noSession);
    void navigate('/', { replace: true });
  }, [result.status, navigate]);

  const ready = result.status === 'ready' ? result : null;
  const sessionId = ready?.session.id;
  const blocks = ready?.blocks;

  // 운동을 추가하고 돌아오면 첫 추가 블록으로 스크롤한다(T6 4.2.1절 #3).
  useEffect(() => {
    const target = scrollTarget.current;
    if (!target || !blocks?.some((block) => block.exercise.id === target)) return;
    scrollTarget.current = null;
    document
      .querySelector(`[data-exercise-id="${target}"]`)
      ?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [blocks]);

  const openSettings = useCallback(() => void navigate('/settings'), [navigate]);

  // 휴식 타이머 (T6 4.4절). 다음 세트는 화면 순서상 첫 번째 미완료 세트(T6 3.2절 #5).
  const nextSet = useMemo(() => findNextSet(blocks), [blocks]);
  const nextSetLabel = nextSet
    ? `${nextSet.block.exercise.name} ${nextSet.set.setOrder + 1}세트`
    : null;
  const restTotalSec = useMemo(
    () => restTotal(ready?.session.restTimerEndsAt ?? null, blocks),
    [ready?.session.restTimerEndsAt, blocks],
  );
  const onRestSaveFailure = useCallback(
    (error: unknown, onRetry: () => void) =>
      notifySaveFailure(error, { onRetry, onOpenSettings: openSettings }),
    [openSettings],
  );
  const rest = useRestTimer(ready?.session ?? null, nextSetLabel, onRestSaveFailure);
  const openRestSheet = useRestTimerStore((state) => state.openSheet);
  const focusAfterRest = useRef<UUID | null>(null);

  // 다음 세트로: 시트를 닫고 다음 미완료 세트 행으로 스크롤·포커스(T6 3.2절 종료 #2).
  const goToNextSet = () => {
    focusAfterRest.current = nextSet?.set.id ?? null;
    rest.closeSheet();
  };
  const onRestSheetClosed = (event: Event) => {
    const target = focusAfterRest.current;
    focusAfterRest.current = null;
    if (!target) return;
    const row = document.querySelector<HTMLElement>(`[data-set-id="${target}"]`);
    if (!row) return;
    event.preventDefault();
    row.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    (row.querySelector<HTMLElement>('input, [role="checkbox"]') ?? row).focus();
  };

  const excludedIds = useMemo(() => blocks?.map((block) => block.exercise.id) ?? [], [blocks]);

  // 선택 모드 S-02에서 고른 운동을 블록으로 추가한다. 실패하면 선택 화면에 머문다(T6 4.2.4절).
  async function addExercises(exerciseIds: UUID[]): Promise<boolean> {
    if (!sessionId) return false;
    try {
      const added = await sessions.addExercises(sessionId, exerciseIds);
      scrollTarget.current = added.sets[0]?.exerciseId ?? null;
      if (added.skippedExerciseIds.length > 0) {
        // 선택 중 다른 탭에서 추가된 운동은 건너뛴다(T6 4.2.4절).
        const skipped = await Promise.all(
          added.skippedExerciseIds.map((id) => exercises.getById(id, { includeDeleted: true })),
        );
        const names = skipped.flatMap((exercise) => (exercise ? [exercise.name] : []));
        notify.info(`이미 추가된 운동은 건너뛰었어요: ${names.join(', ')}`);
      }
      return true;
    } catch (error) {
      console.error(error);
      notify.error(WORKOUT_TEXTS.addFailed, {
        action: {
          label: RETRY_LABEL,
          onClick: async () => {
            const ok = await addExercises(exerciseIds);
            if (ok && pathnameRef.current === PICKER_PATH) void navigate(-1);
          },
        },
      });
      return false;
    }
  }
  const pickerContext: ExercisePickerContext = {
    target: 'session',
    onPick: addExercises,
    excludedIds,
  };

  const runOrNotify = async (save: () => Promise<unknown>) => {
    try {
      await save();
      return true;
    } catch (error) {
      notifySaveFailure(error, { onRetry: () => void save(), onOpenSettings: openSettings });
      return false;
    }
  };

  const addSet = (block: ExerciseBlock) => {
    if (!sessionId) return;
    void runOrNotify(() => sets.addSet(sessionId, block.exercise.id));
  };

  // 확인 없이 지우고 5초 동안 되돌릴 수 있다(IA 5.4절).
  const removeExercise = async (block: ExerciseBlock) => {
    if (!sessionId) return;
    try {
      const removed = await sessions.removeExercise(sessionId, block.exercise.id);
      notify.undoable(`${withObjectParticle(block.exercise.name)} 삭제했어요`, async () => {
        await sessions.restoreExercise(removed);
      });
    } catch (error) {
      notifySaveFailure(error, { onOpenSettings: openSettings });
    }
  };

  const removeSet = async (block: ExerciseBlock, set: WorkoutSet) => {
    try {
      await sets.remove(set.id);
      notify.undoable(`${block.exercise.name} ${set.setOrder + 1}세트를 삭제했어요`, async () => {
        await sets.restore(set.id);
      });
    } catch (error) {
      notifySaveFailure(error, { onOpenSettings: openSettings });
    }
  };

  const setFailed = useCallback((setId: UUID, failed: boolean) => {
    setFailedSetIds((prev) => {
      if (prev.has(setId) === failed) return prev;
      const next = new Set(prev);
      if (failed) next.add(setId);
      else next.delete(setId);
      return next;
    });
  }, []);

  const rowHandlers = (block: ExerciseBlock) => (set: WorkoutSet) => ({
    onUpdate: (patch: Parameters<typeof sets.update>[1]) => sets.update(set.id, patch),
    // 완료하면 휴식 타이머가 시작되고 시트가 열린다(T6 4.4.3절).
    onComplete: async (values: Parameters<typeof sets.complete>[1]) => {
      const completed = await sets.complete(set.id, values, block.restSec);
      openRestSheet();
      return completed;
    },
    onUncomplete: () => sets.uncomplete(set.id),
    onRemove: () => void removeSet(block, set),
    onFailureChange: (failed: boolean) => setFailed(set.id, failed),
  });

  // 세션 종료·취소 (T6 4.6.3·4.6.4절). 저장이 끝나 진행 중 세션이 사라져도 "세션 없음" 이동은 하지 않는다.
  const [endDialog, setEndDialog] = useState<'finish' | 'empty' | 'cancel' | null>(null);
  const counts = useMemo(() => countSets(blocks), [blocks]);

  const leave = (ended: WorkoutSession) => {
    rest.clear();
    if (ended.deletedAt === null) {
      void navigate(`/workout/summary/${ended.id}`, { replace: true });
      return;
    }
    void navigate('/', { replace: true });
    // 그사이 새 세션을 시작했으면 되살리지 않고 IA 5.7절 다이얼로그를 띄운다.
    notify.undoable(FINISH_TEXTS.deleted, async () => {
      try {
        await sessions.restore(ended.id);
      } catch (error) {
        if (!handleSessionConflict(error)) throw error;
      }
    });
  };

  /** 실패하면 오류를 다시 던진다. 다이얼로그에서 부르면 다이얼로그가 오류 상태가 된다 */
  const end = async (run: (id: UUID) => Promise<WorkoutSession>) => {
    if (!sessionId) return;
    leaving.current = true;
    try {
      leave(await run(sessionId));
    } catch (error) {
      leaving.current = false;
      throw error;
    }
  };
  const finish = () => end((id) => sessions.finish(id));
  const cancel = () => end((id) => sessions.cancel(id));

  // 미완료 세트가 없으면 다이얼로그 없이 종료하고, 실패는 토스트로 알린다(T6 4.6.6절).
  const finishNow = async () => {
    try {
      await finish();
    } catch (error) {
      notifySaveFailure(error, { onRetry: () => void finishNow(), onOpenSettings: openSettings });
    }
  };

  const onFinish = () => {
    if (!ready || failedSetIds.size > 0) return;
    if (counts.completed === 0) setEndDialog('empty');
    else if (counts.incomplete > 0) setEndDialog('finish');
    else void finishNow();
  };

  const hasUnsaved = failedSetIds.size > 0;
  const title = ready ? (ready.routineName ?? WORKOUT_TEXTS.emptySessionTitle) : defaultTitle;
  const full = (blocks?.length ?? 0) >= MAX_EXERCISES_PER_SESSION;

  return (
    <section data-screen="S-08" className="flex min-h-svh flex-col pb-24">
      <PageHeader
        title={title}
        onBack={onBack}
        actions={
          ready && (
            <div className="flex items-center gap-2 pr-1">
              <ElapsedTime startedAt={ready.session.startedAt} />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={hasUnsaved}
                aria-describedby={hasUnsaved ? 'workout-unsaved' : undefined}
                onClick={onFinish}
              >
                {WORKOUT_TEXTS.finish}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={WORKOUT_TEXTS.more}
                  className="flex touch-target items-center justify-center rounded-md"
                >
                  <EllipsisVerticalIcon aria-hidden="true" className="size-6" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem variant="destructive" onSelect={() => setEndDialog('cancel')}>
                    <Trash2Icon aria-hidden="true" />
                    {FINISH_TEXTS.cancelMenu}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        }
      />
      <RestIndicator timer={rest} />
      {hasUnsaved && (
        <p
          id="workout-unsaved"
          role="alert"
          className="flex items-center gap-1 border-b bg-unsaved-soft px-4 py-2 text-sm text-unsaved-soft-foreground"
        >
          <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
          {WORKOUT_TEXTS.unsavedBlocksFinish}
        </p>
      )}

      <LoadingRegion
        loading={result.status === 'loading' || result.status === 'none'}
        skeleton={<SessionSkeleton />}
      >
        {result.status === 'error' ? (
          <EmptyState variant="error" action={{ label: '다시 시도', onClick: retry }} />
        ) : ready && ready.blocks.length === 0 ? (
          <EmptyState
            icon={DumbbellIcon}
            title={WORKOUT_TEXTS.emptyTitle}
            description={WORKOUT_TEXTS.emptyDescription}
            action={{
              label: WORKOUT_TEXTS.addExercise,
              onClick: () => void navigate('exercises'),
            }}
          />
        ) : ready ? (
          <>
            {ready.blocks.map((block) => (
              <ExerciseBlockCard
                key={block.exercise.id}
                block={block}
                sessionId={ready.session.id}
                onAddSet={() => addSet(block)}
                onRemoveExercise={() => void removeExercise(block)}
                rowHandlers={rowHandlers(block)}
                onOpenSettings={openSettings}
              />
            ))}
            <div className="flex flex-col items-center gap-1 px-4 py-4">
              {full ? (
                <>
                  <Button type="button" variant="outline" disabled aria-describedby="workout-limit">
                    <PlusIcon aria-hidden="true" />
                    {WORKOUT_TEXTS.addExercise}
                  </Button>
                  <p id="workout-limit" className="text-sm text-muted-foreground">
                    {WORKOUT_TEXTS.exerciseLimit}
                  </p>
                </>
              ) : (
                <Button asChild variant="outline">
                  <Link to="exercises">
                    <PlusIcon aria-hidden="true" />
                    {WORKOUT_TEXTS.addExercise}
                  </Link>
                </Button>
              )}
            </div>
          </>
        ) : null}
      </LoadingRegion>
      <RestTimerSheet
        timer={rest}
        totalSec={restTotalSec}
        nextSetLabel={nextSetLabel}
        onNextSet={goToNextSet}
        onCloseAutoFocus={onRestSheetClosed}
      />
      <ConfirmDialog
        open={endDialog === 'finish'}
        onOpenChange={(open) => !open && setEndDialog(null)}
        title={FINISH_TEXTS.confirmTitle}
        description={FINISH_TEXTS.confirmDescription(counts.incomplete)}
        confirmLabel={FINISH_TEXTS.confirm}
        onConfirm={finish}
      />
      <ConfirmDialog
        open={endDialog === 'empty'}
        onOpenChange={(open) => !open && setEndDialog(null)}
        title={FINISH_TEXTS.emptyTitle}
        description={FINISH_TEXTS.emptyDescription}
        confirmLabel={FINISH_TEXTS.deleteSession}
        tone="destructive"
        onConfirm={finish}
      />
      <ConfirmDialog
        open={endDialog === 'cancel'}
        onOpenChange={(open) => !open && setEndDialog(null)}
        title={FINISH_TEXTS.cancelTitle}
        description={FINISH_TEXTS.cancelDescription}
        confirmLabel={FINISH_TEXTS.deleteSession}
        tone="destructive"
        onConfirm={cancel}
      />
      <Outlet context={pickerContext} />
    </section>
  );
}

function countSets(blocks: readonly ExerciseBlock[] | undefined) {
  let completed = 0;
  let incomplete = 0;
  for (const block of blocks ?? []) {
    for (const set of block.sets) {
      if (set.isCompleted) completed += 1;
      else incomplete += 1;
    }
  }
  return { completed, incomplete };
}

function findNextSet(blocks: readonly ExerciseBlock[] | undefined) {
  for (const block of blocks ?? []) {
    const set = block.sets.find((s) => !s.isCompleted);
    if (set) return { block, set };
  }
  return null;
}

/** 이번 휴식 길이: 종료 예정 시각 - 마지막 세트 완료 시각. 진행 링 비율에만 쓴다 */
function restTotal(endsAt: IsoDateTime | null, blocks: readonly ExerciseBlock[] | undefined) {
  if (endsAt === null || !blocks) return null;
  let last = Number.NEGATIVE_INFINITY;
  for (const block of blocks) {
    for (const set of block.sets) {
      if (set.completedAt) last = Math.max(last, Date.parse(set.completedAt));
    }
  }
  if (!Number.isFinite(last)) return null;
  const sec = (Date.parse(endsAt) - last) / 1000;
  return sec > 0 ? sec : null;
}

/** 경과 시간 `now - startedAt`, 1초마다 갱신. 스크린리더는 매초 읽지 않는다(IA 5.6절) */
function ElapsedTime({ startedAt }: { startedAt: IsoDateTime }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span aria-live="off" className="text-num-lg tabular-nums">
      <span className="sr-only">경과 시간 </span>
      {formatTimer((now - Date.parse(startedAt)) / 1000)}
    </span>
  );
}

function SessionSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
