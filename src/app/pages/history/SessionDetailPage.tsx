import { ChevronRightIcon, EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { sessionSummary, type SessionSummary } from '@/domain/calc';
import { sessionLocalDate } from '@/domain/date';
import type { TrackingType } from '@/domain/enums';
import { SessionNotEditableError } from '@/domain/errors';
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
import { useRepositories } from '@/state/useRepositories';
import { useSessionDetail } from '@/state/useSessionDetail';
import {
  BusyButton,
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
import { DiscardChangesDialog } from '../../navigation/DiscardChangesDialog';
import { useOverlay } from '../../navigation/overlayStack';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { useUnsavedChangesBlocker } from '../../navigation/useUnsavedChangesBlocker';
import { HISTORY_TEXTS as T, SESSION_EDIT_TEXTS as E } from './historyTexts';
import {
  addDraftSet,
  draftFromDetail,
  draftSetCount,
  editInputId,
  removeDraftSet,
  restoreDraftSet,
  sameDraft,
  toCompletedSessionDraft,
  updateDraftSet,
  validateDraft,
  type DraftErrors,
  type SessionDraft,
  type TimeField,
} from './sessionDraft';
import { SessionEditor, type DraftTimeInput } from './SessionEditor';

interface EditState {
  /** 수정 모드에 들어갈 때의 세션 시각. 바꾸지 않은 칸은 이 값(초 포함)을 그대로 저장한다 */
  original: { startedAt: string; endedAt: string };
  initial: SessionDraft;
  draft: SessionDraft;
  /** 지금 초안의 검증 결과 */
  errors: DraftErrors;
  /** blur한 칸: `start`, `end`, `{세트 key}:{칸}` */
  touched: string[];
  /** `저장`을 한 번 눌렀으면 모든 오류를 보여 준다 */
  submitted: boolean;
  /** 세트 삭제 실행 취소가 다른 수정 모드에 적용되지 않게 구분한다 */
  token: number;
}

const NO_ERRORS: DraftErrors = { sets: {} };
let editToken = 0;

/** 초안을 바꾸고 검증을 다시 한다 */
function withDraft(
  edit: EditState,
  draft: SessionDraft,
  touched: string[] = edit.touched,
): EditState {
  return {
    ...edit,
    draft,
    touched,
    errors: validateDraft(draft, edit.original, new Date()) ?? NO_ERRORS,
  };
}

/** 보여 줄 오류: 저장을 눌렀으면 전부, 아니면 blur한 칸만 (T6 3.4절 수정 모드 인라인 오류) */
function shownErrors(edit: EditState): DraftErrors {
  if (edit.submitted) return edit.errors;
  const touched = new Set(edit.touched);
  const sets: DraftErrors['sets'] = {};
  for (const [key, fields] of Object.entries(edit.errors.sets)) {
    const shown = Object.fromEntries(
      Object.entries(fields).filter(([field]) => touched.has(`${key}:${field}`)),
    );
    if (Object.keys(shown).length > 0) sets[key] = shown;
  }
  return {
    start: touched.has('start') ? edit.errors.start : undefined,
    end: touched.has('end') ? edit.errors.end : undefined,
    sets,
  };
}

/** 화면 순서대로 첫 오류 칸의 id */
function firstErrorId(draft: SessionDraft, errors: DraftErrors): string | undefined {
  if (errors.start) return editInputId.time('start');
  if (errors.end) return editInputId.time('end');
  for (const block of draft.blocks) {
    for (const set of block.sets) {
      const fields = errors.sets[set.key];
      const field = fields && (['weight', 'reps', 'durationSec'] as const).find((f) => fields[f]);
      if (field) return editInputId.set(set.key, field);
    }
  }
  return undefined;
}

/**
 * S-12 세션 상세 `/history/sessions/:sessionId` (T6 3.4절, 5.3절). 보기 모드와 수정 모드(경로는 같다)가 있다.
 * 살아 있는 `COMPLETED` 세션만 보여 주고, 삭제됐거나 없으면 `/history`, 진행 중이면 `/workout`으로 대체 이동한다.
 */
export function SessionDetailPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const { sessions } = useRepositories();
  const { result, retry } = useSessionDetail(sessionId);
  const detail = result.status === 'ready' ? result.detail : null;
  const session = detail?.session ?? null;
  const missing = result.status === 'missing';
  const inProgress = session?.status === 'IN_PROGRESS';
  const viewable = session?.status === 'COMPLETED';

  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [emptyOpen, setEmptyOpen] = useState(false);
  /** 삭제 중에는 구독이 `missing`으로 바뀌어도 "없는 세션" 안내를 띄우지 않는다 */
  const deletingRef = useRef(false);

  // 삭제했거나 세션이 사라져 화면을 떠날 때는 변경 확인을 건너뛴다. 막기 조건이 풀린 뒤 이동하도록 Effect에서 이동한다.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const changed = edit !== null && !sameDraft(edit.draft, edit.initial);
  const dirty = changed && leave === null && !missing;
  const blocker = useUnsavedChangesBlocker(dirty);
  useEffect(() => {
    leave?.();
  }, [leave]);
  const leaveWith = (go: () => void) => setLeave(() => go);
  const toHistory = () => void navigate('/history', { replace: true });

  // 화면을 보는 중에 삭제됨(다른 탭, 가져오기): 저장하지 않은 변경이 있었으면 따로 알린다(T6 3.4절 진입 조건).
  const changedRef = useRef(changed);
  useEffect(() => {
    changedRef.current = changed;
  });
  useEffect(() => {
    if (missing && !deletingRef.current) {
      notify.info(changedRef.current ? E.deletedWhileEditing : T.notFound);
      void navigate('/history', { replace: true });
    } else if (inProgress) {
      void navigate('/workout', { replace: true });
    }
  }, [missing, inProgress, navigate]);

  // 브라우저 닫기·새로고침은 기본 경고
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const startEdit = () => {
    if (!detail) return;
    const draft = draftFromDetail(detail);
    const { startedAt, endedAt } = detail.session;
    setEdit({
      original: { startedAt, endedAt: endedAt ?? startedAt },
      initial: draft,
      draft,
      errors: NO_ERRORS,
      touched: [],
      submitted: false,
      token: ++editToken,
    });
  };

  const cancelEdit = () => {
    if (saving) return;
    if (changed) setDiscardOpen(true);
    else setEdit(null);
  };
  // Android 뒤로·ESC는 `취소`와 같다. 다이얼로그가 열려 있으면 다이얼로그가 먼저 닫힌다.
  useOverlay(edit !== null && !discardOpen && !emptyOpen && !blocker.open, cancelEdit);

  const changeTime = (input: DraftTimeInput, value: string) =>
    setEdit((cur) => cur && withDraft(cur, { ...cur.draft, [input]: value }));
  const blurTime = (which: TimeField) =>
    setEdit((cur) => cur && withDraft(cur, cur.draft, [...cur.touched, which]));
  const changeSet = (
    exerciseId: string,
    key: string,
    field: 'weight' | 'reps' | 'durationSec',
    value: number | null,
  ) =>
    setEdit(
      (cur) =>
        cur &&
        withDraft(cur, updateDraftSet(cur.draft, exerciseId, key, field, value), [
          ...cur.touched,
          `${key}:${field}`,
        ]),
    );
  const addSet = (exerciseId: string) =>
    setEdit((cur) => cur && withDraft(cur, addDraftSet(cur.draft, exerciseId)));
  const removeSet = (exerciseId: string, key: string) => {
    if (!edit) return;
    const { draft, removed } = removeDraftSet(edit.draft, exerciseId, key);
    if (!removed) return;
    const { token } = edit;
    setEdit(withDraft(edit, draft));
    notify.undoable(E.setRemoved, () =>
      setEdit((cur) =>
        cur && cur.token === token ? withDraft(cur, restoreDraftSet(cur.draft, removed)) : cur,
      ),
    );
  };

  const save = async (): Promise<void> => {
    if (!edit || saving) return;
    const errors = validateDraft(edit.draft, edit.original, new Date());
    if (errors) {
      setEdit({ ...edit, errors, submitted: true });
      const id = firstErrorId(edit.draft, errors);
      if (id) document.getElementById(id)?.focus();
      return;
    }
    if (draftSetCount(edit.draft) === 0) {
      setEmptyOpen(true);
      return;
    }
    if (sameDraft(edit.draft, edit.initial)) {
      setEdit(null);
      return;
    }
    setSaving(true);
    try {
      await sessions.updateCompleted(sessionId, toCompletedSessionDraft(edit.draft, edit.original));
      setEdit(null);
      notify.success(E.saved);
    } catch (error) {
      if (error instanceof SessionNotEditableError) {
        notify.info(E.deletedWhileEditing);
        leaveWith(toHistory);
      } else {
        notifySaveFailure(error, {
          onRetry: save,
          onOpenSettings: () => void navigate('/settings'),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const undoDelete = async (): Promise<void> => {
    try {
      await sessions.restore(sessionId);
      notify.info(E.restored);
    } catch (error) {
      console.error(error);
      notify.error(E.restoreFailed, { action: { label: RETRY_LABEL, onClick: undoDelete } });
    }
  };

  /** 세션 삭제 (T6 5.3.4절). 실패하면 다이얼로그가 오류 상태로 남는다 */
  const removeSession = async (): Promise<void> => {
    deletingRef.current = true;
    try {
      await sessions.remove(sessionId);
    } catch (error) {
      if (!(error instanceof SessionNotEditableError)) {
        deletingRef.current = false;
        throw error;
      }
      // 그사이 다른 탭에서 삭제됨: 없는 세션과 같이 처리한다
      notify.info(T.notFound);
      leaveWith(toHistory);
      return;
    }
    leaveWith(toHistory);
    notify.undoable(E.deleted, undoDelete);
  };

  const title = edit ? E.title : session ? formatDate(sessionLocalDate(session)) : T.detailTitle;
  const header = edit ? (
    <PageHeader
      title={title}
      leading={
        <Button
          type="button"
          variant="ghost"
          className="px-2"
          disabled={saving}
          onClick={cancelEdit}
        >
          {E.cancel}
        </Button>
      }
      actions={
        <BusyButton type="button" busy={saving} onClick={() => void save()}>
          {E.save}
        </BusyButton>
      }
    />
  ) : (
    <PageHeader
      title={title}
      onBack={onBack}
      actions={
        <SessionMoreMenu
          disabled={!viewable}
          onEdit={startEdit}
          onDelete={() => setDeleteOpen(true)}
        />
      }
    />
  );

  return (
    <>
      {header}
      <section data-screen="S-12" className="flex flex-col gap-4 px-4 py-4">
        <LoadingRegion loading={result.status === 'loading'} skeleton={<DetailSkeleton />}>
          {result.status === 'error' && (
            <EmptyState variant="error" action={{ label: RETRY_LABEL, onClick: retry }} />
          )}
          {result.status === 'ready' && viewable && edit && (
            <SessionEditor
              draft={edit.draft}
              errors={shownErrors(edit)}
              onTimeChange={changeTime}
              onTimeBlur={blurTime}
              onSetChange={changeSet}
              onRemoveSet={removeSet}
              onAddSet={addSet}
            />
          )}
          {result.status === 'ready' && viewable && !edit && (
            <SessionView
              session={result.detail.session}
              sets={result.detail.sets}
              exercises={result.detail.exercises}
              routineName={result.routineName}
            />
          )}
        </LoadingRegion>
      </section>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={E.deleteTitle}
        description={
          session && result.status === 'ready'
            ? E.deleteDescription(
                formatMonthDay(session.startedAt),
                result.routineName ?? T.emptySession,
                result.detail.sets.length,
              )
            : undefined
        }
        confirmLabel={E.deleteConfirm}
        tone="destructive"
        onConfirm={removeSession}
      />
      <ConfirmDialog
        open={emptyOpen}
        onOpenChange={setEmptyOpen}
        title={E.emptyTitle}
        description={E.emptyDescription}
        confirmLabel={E.emptyConfirm}
        tone="destructive"
        onConfirm={removeSession}
      />
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="변경 사항을 버릴까요?"
        description="저장하지 않은 내용은 사라져요."
        confirmLabel="버리기"
        tone="destructive"
        onConfirm={() => setEdit(null)}
      />
      <DiscardChangesDialog blocker={blocker} />
    </>
  );
}

/** 헤더 `[...]` 메뉴: `수정`, `세션 삭제` (T6 3.4절 #1). 세션을 다 읽기 전에는 비활성 */
function SessionMoreMenu({
  disabled,
  onEdit,
  onDelete,
}: {
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={T.more}
        disabled={disabled}
        className="flex touch-target items-center justify-center rounded-md disabled:opacity-50"
      >
        <EllipsisVerticalIcon aria-hidden="true" className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <PencilIcon aria-hidden="true" />
          {T.edit}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2Icon aria-hidden="true" />
          {T.deleteSession}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
  const sameDay =
    new Date(session.startedAt).toDateString() === new Date(session.endedAt).toDateString();
  return `${start} ~ ${sameDay ? end : `${formatMonthDay(session.endedAt)} ${end}`}`;
}

function SessionView({ session, sets, exercises, routineName }: SessionViewProps) {
  const lookup = new Map(exercises.map((e) => [e.id, e]));
  const summary = sessionSummary(session, sets, lookup);
  const blocks = toBlocks(sets, exercises);
  const rows: Array<[string, string]> = [
    [T.sessionDuration, formatDuration(summary.sessionDurationSec)],
  ];
  if (summary.weightRepsSetCount > 0) rows.push([T.volume, formatVolume(summary.volumeKg)]);
  if (summary.repsOnlySetCount > 0) rows.push([T.totalReps, formatReps(summary.totalReps)]);
  if (summary.durationSetCount > 0)
    rows.push([T.totalDuration, formatTimer(summary.totalDurationSec)]);
  rows.push([T.setCount, formatSetCount(summary.setCount)]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold break-words">{routineName ?? T.emptySession}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">{timeRange(session)}</p>
      </div>
      <dl aria-label={T.summaryRegion} className="flex flex-col gap-1 rounded-2xl bg-card p-4">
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
    <section aria-label={name} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
      <h3>
        {exercise ? (
          <button
            type="button"
            onClick={() => void navigate(`/exercises/${block.exerciseId}`)}
            className="flex w-full items-center gap-2 rounded-md text-left"
          >
            {heading}
            <span className="sr-only">, {T.exerciseHint}</span>
            <ChevronRightIcon
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground"
            />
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
        <p className="text-sm text-muted-foreground tabular-nums">
          {blockTotal(summary, trackingType)}
        </p>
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
      <div className="flex flex-col gap-2 rounded-2xl bg-card p-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-full" />
        ))}
      </div>
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}
