import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlertIcon, PlusIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react';
import { useFieldArray, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { Link, Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { TEXT_LIMITS } from '@/domain/constants';
import { RoutineNotFoundError } from '@/domain/errors';
import { copyRoutineName, formatRoutineSummary, withObjectParticle } from '@/domain/routineFormat';
import {
  EMPTY_ROUTINE_FORM,
  newRoutineFormItem,
  routineFormSchema,
  toRoutineExerciseInput,
  toRoutineFormValues,
  totalTargetSets,
  type RoutineFormValues,
} from '@/domain/schemas/routineForm';
import type { Exercise, UUID } from '@/domain/types';
import { useExerciseList } from '@/state/useExerciseList';
import { useRepositories } from '@/state/useRepositories';
import {
  BusyButton,
  EmptyState,
  LoadingRegion,
  notify,
  notifySaveFailure,
} from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { DiscardChangesDialog } from '../../navigation/DiscardChangesDialog';
import { useOwnScreen } from '../../navigation/screenHandle';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { useUnsavedChangesBlocker } from '../../navigation/useUnsavedChangesBlocker';
import type { ExercisePickerContext } from '../PlaceholderPage';
import { COPY_FROM_PARAM, copyPath } from './copyParam';
import { ReorderHelp } from './ReorderHandle';
import { RoutineItemCard } from './RoutineItemCard';
import { RoutineMoreMenu } from './RoutineMoreMenu';
import { ROUTINE_EDITOR_TEXTS, ROUTINE_MENU_TEXTS } from './routineEditorTexts';
import { useRoutineDelete } from './useRoutineDelete';

/**
 * S-06 루틴 생성 `/routines/new`·편집 `/routines/:routineId/edit` (T5 4장).
 * 복제는 `/routines/new?copyFrom=:id`로 원본 값을 채운 새 루틴 폼이다(T5 7.1절).
 */
export function RoutineEditorPage() {
  const { routineId } = useParams();
  const [searchParams] = useSearchParams();
  const copyFrom =
    routineId === undefined ? (searchParams.get(COPY_FROM_PARAM) ?? undefined) : undefined;
  return (
    <RoutineEditor
      key={routineId ?? `new:${copyFrom ?? ''}`}
      routineId={routineId}
      copyFrom={copyFrom}
    />
  );
}

type LoadState = 'loading' | 'ready' | 'error';
/** 저장 뒤 떠나는 방식. 정해지면 이동 확인을 끄고 이동한다 */
type Exit = null | 'back' | 'list';

function RoutineEditor({
  routineId,
  copyFrom,
}: {
  routineId: UUID | undefined;
  /** 복제할 원본 루틴 id. 새 루틴일 때만 */
  copyFrom: UUID | undefined;
}) {
  const { routines, exercises } = useRepositories();
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const title = useOwnScreen()?.handle.title ?? '';
  const isNew = routineId === undefined;

  const form = useForm<RoutineFormValues>({
    resolver: zodResolver(routineFormSchema),
    defaultValues: EMPTY_ROUTINE_FORM,
    mode: 'onTouched',
    shouldFocusError: false,
  });
  const { control, register, handleSubmit, getValues, reset, setFocus, formState } = form;
  const { fields, append, remove, insert, move } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });
  const note = useWatch({ control, name: 'note' });

  const sourceId = routineId ?? copyFrom;
  const [load, setLoad] = useState<LoadState>(sourceId === undefined ? 'ready' : 'loading');
  /** 저장된 루틴 이름. 삭제 확인 문구에 쓴다 */
  const [savedName, setSavedName] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exit, setExit] = useState<Exit>(null);
  const [liftedIndex, setLiftedIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const listRef = useRef<HTMLOListElement>(null);
  const addRef = useRef<HTMLAnchorElement>(null);
  const nameId = useId();
  const noteId = useId();

  // 편집: 루틴과 항목의 운동 정보를 한 번 읽어 폼을 채운다. 없거나 삭제됐으면 목록으로(T5 4.7절).
  // 복제: 원본 값으로 채우되 이름에 ` (사본)`을 붙이고 항목 id는 비운다. 원본이 없으면 빈 새 루틴(T5 7.1절).
  useEffect(() => {
    if (sourceId === undefined) return;
    let cancelled = false;
    void (async () => {
      try {
        const found = await routines.getWithExercises(sourceId);
        if (cancelled) return;
        if (!found) {
          if (routineId === undefined) {
            notify.info(ROUTINE_EDITOR_TEXTS.missingCopySource);
            void navigate('/routines/new', { replace: true });
          } else {
            notify.info(ROUTINE_EDITOR_TEXTS.missingRoutine);
            void navigate('/routines', { replace: true });
          }
          return;
        }
        const metas = await Promise.all(
          found.exercises.map((item) =>
            exercises.getById(item.exerciseId, { includeDeleted: true }),
          ),
        );
        if (cancelled) return;
        const byId = new Map(metas.filter((e) => e !== undefined).map((e) => [e.id, e]));
        const values = toRoutineFormValues(found.routine, found.exercises, byId);
        if (routineId === undefined) {
          reset({
            ...values,
            name: copyRoutineName(values.name),
            items: values.items.map((item) => ({ ...item, itemId: null })),
          });
        } else {
          reset(values);
          setSavedName(found.routine.name);
        }
        setLoad('ready');
      } catch (error) {
        console.error('[routines] 루틴 불러오기 실패', error);
        if (!cancelled) setLoad('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sourceId, routineId, routines, exercises, navigate, reset, attempt]);

  // 다른 곳에서 삭제된 운동을 표시한다(T5 4.7절).
  const { result: exerciseList } = useExerciseList();
  const aliveIds = useMemo(
    () =>
      exerciseList.status === 'ready' ? new Set(exerciseList.exercises.map((e) => e.id)) : null,
    [exerciseList],
  );

  const dirty = formState.isDirty && exit === null;
  const blocker = useUnsavedChangesBlocker(dirty);
  useEffect(() => {
    if (!dirty) return;
    // 새로고침·창 닫기는 브라우저 기본 경고(T5 4.7절)
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const leave = useEffectEvent((to: Exit) => {
    if (to === 'back') onBack?.();
    else if (to === 'list') void navigate('/routines', { replace: true });
  });
  useEffect(() => {
    if (exit) leave(exit);
  }, [exit]);

  // 선택 모드 S-02에서 고른 운동을 목록 끝에 붙인다(T5 4.3절). 이미 있는 운동은 고를 수 없다.
  const excludedIds = useMemo(() => items.map((item) => item.exerciseId), [items]);
  const addExercises = useCallback(
    async (ids: UUID[]) => {
      const found = await Promise.all(ids.map((id) => exercises.getById(id)));
      const present = new Set(getValues('items').map((item) => item.exerciseId));
      const added = found.filter((e): e is Exercise => e !== undefined && !present.has(e.id));
      if (added.length === 0) return;
      const start = getValues('items').length;
      append(added.map(newRoutineFormItem), { shouldFocus: false });
      requestAnimationFrame(() => {
        listRef.current
          ?.querySelector(`[data-item-index="${start}"]`)
          ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      });
    },
    [exercises, getValues, append],
  );
  const pickerContext = useMemo<ExercisePickerContext>(
    () => ({ target: 'routine', onPick: (ids) => void addExercises(ids), excludedIds }),
    [addExercises, excludedIds],
  );

  const announcePosition = (index: number) => {
    const values = getValues('items');
    const name = values[index]?.name;
    if (name) setAnnouncement(`${name}, ${values.length}개 중 ${index + 1}번째`);
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= fields.length || from === to) return;
    move(from, to);
    announcePosition(to);
  };

  // 확인 없이 빼고 5초 동안 되돌릴 수 있다. 저장해야 DB에 반영된다(T5 4.3절).
  const removeItem = (index: number) => {
    const removed = getValues(`items.${index}`);
    remove(index);
    notify.undoable(`${withObjectParticle(removed.name)} 뺐어요`, () => {
      const current = getValues('items');
      if (current.some((item) => item.exerciseId === removed.exerciseId)) return;
      insert(Math.min(index, current.length), removed, { shouldFocus: false });
    });
  };

  const onValid = async (values: RoutineFormValues) => {
    setSaving(true);
    try {
      await routines.save(
        { ...(routineId !== undefined && { id: routineId }), name: values.name, note: values.note },
        values.items.map(toRoutineExerciseInput),
      );
      // 화면이 바뀌므로 성공 토스트는 띄우지 않는다(T5 4.5절).
      setExit('back');
    } catch (error) {
      setSaving(false);
      if (error instanceof RoutineNotFoundError) {
        console.error(error);
        notify.error(ROUTINE_EDITOR_TEXTS.deletedOnSave);
        setExit('list');
        return;
      }
      notifySaveFailure(error, {
        onRetry: () => void submit(),
        onOpenSettings: () => void navigate('/settings'),
      });
    }
  };

  // 첫 오류로 포커스: 이름 칸, 아니면 운동 추가 버튼(T5 4.1.1절, 4.5절)
  const onInvalid = (errors: FieldErrors<RoutineFormValues>) => {
    if (errors.name) setFocus('name');
    else if (errors.items) addRef.current?.focus();
  };

  // handleSubmit은 이벤트 때 만든다. 렌더 중에 부르면 onInvalid의 ref 읽기가 렌더로 잡힌다.
  const submit = (event?: FormEvent) => handleSubmit(onValid, onInvalid)(event);

  const itemsError = formState.errors.items?.root?.message ?? formState.errors.items?.message;
  const nameError = formState.errors.name?.message;
  // 편집 헤더 `[...]`: 복제·삭제(T5 7.1절). 삭제하면 이동 확인 없이 목록으로 replace한다.
  const { requestDelete, dialog: deleteDialog } = useRoutineDelete(() => setExit('list'));
  const header = (
    <PageHeader
      title={title}
      onBack={onBack}
      actions={
        routineId !== undefined &&
        load === 'ready' && (
          <RoutineMoreMenu
            label={ROUTINE_MENU_TEXTS.headerTrigger}
            onCopy={() => void navigate(copyPath(routineId))}
            onDelete={() => void requestDelete({ id: routineId, name: savedName })}
          />
        )
      }
    />
  );

  if (load !== 'ready') {
    return (
      <section data-screen="S-06">
        {header}
        <LoadingRegion loading={load === 'loading'} skeleton={<EditorSkeleton />}>
          <EmptyState
            variant="error"
            action={{
              label: '다시 시도',
              onClick: () => {
                setLoad('loading');
                setAttempt((n) => n + 1);
              },
            }}
          />
        </LoadingRegion>
        <Outlet context={pickerContext} />
      </section>
    );
  }

  return (
    <section data-screen="S-06" className="flex min-h-svh flex-col">
      {header}
      <form
        noValidate
        aria-label={title}
        onSubmit={(event) => void submit(event)}
        className="flex flex-1 flex-col"
      >
        <div className="flex flex-col gap-4 px-4 py-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={nameId} className="text-sm font-medium">
              루틴 이름
            </label>
            <Input
              id={nameId}
              autoFocus={isNew}
              autoComplete="off"
              maxLength={TEXT_LIMITS.routineName.max}
              placeholder="예: 상체 A"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? `${nameId}-error` : undefined}
              {...register('name')}
            />
            {nameError && <FieldError id={`${nameId}-error`}>{nameError}</FieldError>}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor={noteId} className="text-sm font-medium">
                메모 (선택)
              </label>
              <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                {note.length}/{TEXT_LIMITS.routineNote.max}
              </span>
            </div>
            <textarea
              id={noteId}
              rows={2}
              maxLength={TEXT_LIMITS.routineNote.max}
              className="min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              {...register('note')}
            />
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-3 border-t px-4 py-4">
          <p className="text-sm font-semibold">
            {formatRoutineSummary(items.length, totalTargetSets(items))}
          </p>
          {itemsError && <FieldError>{itemsError}</FieldError>}
          <ReorderHelp />
          <p aria-live="polite" className="sr-only">
            {announcement}
          </p>

          {fields.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm text-muted-foreground">{ROUTINE_EDITOR_TEXTS.noItems}</p>
              <AddExerciseLink linkRef={addRef} />
            </div>
          ) : (
            <>
              <ol ref={listRef} aria-label="루틴 운동 목록" className="flex flex-col gap-3">
                {fields.map((field, index) => (
                  <RoutineItemCard
                    key={field.id}
                    control={control}
                    index={index}
                    count={fields.length}
                    item={field}
                    unavailable={aliveIds !== null && !aliveIds.has(field.exerciseId)}
                    lifted={liftedIndex === index}
                    onLiftChange={(lifted) => setLiftedIndex(lifted ? index : null)}
                    onMove={(from, to) => {
                      moveItem(from, to);
                      if (liftedIndex !== null) setLiftedIndex(to);
                    }}
                    onDrop={announcePosition}
                    onRemove={() => removeItem(index)}
                    listRef={listRef}
                  />
                ))}
              </ol>
              <AddExerciseLink linkRef={addRef} />
            </>
          )}
        </div>

        <div className="sticky bottom-0 z-20 border-t bg-background px-4 pt-3 pb-[calc(var(--fp-safe-bottom)+0.75rem)]">
          <BusyButton type="submit" busy={saving} className="touch-target-lg w-full font-semibold">
            저장
          </BusyButton>
        </div>
      </form>
      <Outlet context={pickerContext} />
      <DiscardChangesDialog blocker={blocker} />
      {deleteDialog}
    </section>
  );
}

function AddExerciseLink({ linkRef }: { linkRef: RefObject<HTMLAnchorElement | null> }) {
  return (
    <Button asChild variant="outline" className="self-center">
      <Link ref={linkRef} to="exercises">
        <PlusIcon aria-hidden="true" />
        운동 추가
      </Link>
    </Button>
  );
}

function FieldError({ id, children }: { id?: string; children: string }) {
  return (
    <p id={id} role="alert" className={cn('flex items-center gap-1 text-sm text-destructive')}>
      <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </p>
  );
}

function EditorSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
