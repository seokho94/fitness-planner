import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlertIcon, LockIcon } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { TEXT_LIMITS, MAX_SECONDARY_MUSCLES } from '@/domain/constants';
import {
  EQUIPMENTS,
  MUSCLE_GROUPS,
  TRACKING_TYPES,
  type MuscleGroup,
  type TrackingType,
} from '@/domain/enums';
import {
  DuplicateExerciseNameError,
  ExerciseNotFoundError,
  TrackingTypeLockedError,
} from '@/domain/errors';
import { exerciseNameLength, normalizeName, sanitizeExerciseName } from '@/domain/exerciseName';
import { EQUIPMENT_LABELS, MUSCLE_LABELS, TRACKING_TYPE_LABELS } from '@/domain/labels';
import {
  EXERCISE_FORM_MESSAGES as M,
  ExerciseFormSchema,
  exerciseNameError,
  type ExerciseFormOutput,
  type ExerciseFormValues,
} from '@/domain/schemas/exerciseForm';
import type { Exercise, UUID } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import {
  BusyButton,
  EmptyState,
  ExerciseThumb,
  FilterChipGroup,
  LoadingRegion,
  notify,
  notifySaveFailure,
} from '@/ui/components/common';
import { Input } from '@/ui/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/ui/components/ui/radio-group';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { DiscardChangesDialog } from '../../navigation/DiscardChangesDialog';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { useUnsavedChangesBlocker } from '../../navigation/useUnsavedChangesBlocker';
import { ExerciseMoreMenu } from './ExerciseMoreMenu';
import { EXERCISE_TEXTS as T, TRACKING_TYPE_DESCRIPTIONS } from './exerciseTexts';
import { useExerciseDelete } from './useExerciseDelete';

const MUSCLE_OPTIONS = MUSCLE_GROUPS.map((value) => ({ value, label: MUSCLE_LABELS[value] }));
const EQUIPMENT_OPTIONS = EQUIPMENTS.map((value) => ({ value, label: EQUIPMENT_LABELS[value] }));
/** 중복 검사는 이름 칸을 떠나고 300ms 뒤에 조회한다(T3 6.4절) */
const DUPLICATE_CHECK_DELAY_MS = 300;
/** 자동으로 바꾼 값 안내를 보이는 시간(T3 6.4절, 8.5절) */
const NOTICE_MS = 3000;

const EMPTY_VALUES: ExerciseFormValues = {
  name: '',
  primaryMuscle: '',
  secondaryMuscles: [],
  equipment: '',
  trackingType: 'WEIGHT_REPS',
};

function toValues(exercise: Exercise): ExerciseFormValues {
  return {
    name: exercise.name,
    primaryMuscle: exercise.primaryMuscle,
    secondaryMuscles: [...exercise.secondaryMuscles],
    equipment: exercise.equipment,
    trackingType: exercise.trackingType,
  };
}

/** 칩 그룹으로 포커스를 옮길 때 첫 활성 칩을 고른다(RHF `setFocus`·첫 오류 필드 포커스, IA 5.5절) */
function chipGroupFocusTarget(element: HTMLElement | null) {
  if (!element) return null;
  return {
    focus: () => element.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(),
  };
}

/** 잠깐 보였다 사라지는 안내 문구 */
function useNotice(): [string | undefined, (message: string) => void] {
  const [message, setMessage] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const pending = timer;
    return () => clearTimeout(pending.current);
  }, []);
  const show = useCallback((next: string) => {
    clearTimeout(timer.current);
    setMessage(next);
    timer.current = setTimeout(() => setMessage(undefined), NOTICE_MS);
  }, []);
  return [message, show];
}

/** S-04 운동 추가 `/exercises/new`, 운동 편집 `/exercises/:exerciseId/edit` (T3 6~8장) */
export function ExerciseFormPage() {
  const { exerciseId } = useParams();
  if (exerciseId === undefined) return <ExerciseForm />;
  return <ExerciseEditLoader key={exerciseId} exerciseId={exerciseId} />;
}

type LoadState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; exercise: Exercise };

/** 편집할 운동을 한 번 읽는다. 없거나 기본 운동·삭제된 운동이면 다른 화면으로 대체 이동한다(T3 7.5절) */
function ExerciseEditLoader({ exerciseId }: { exerciseId: UUID }) {
  const { exercises } = useRepositories();
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    exercises.getById(exerciseId, { includeDeleted: true }).then(
      (exercise) => {
        if (!active) return;
        if (!exercise) {
          notify.info(T.notFound);
          void navigate('/exercises', { replace: true });
        } else if (!exercise.isCustom || exercise.deletedAt !== null) {
          // 기본 운동은 편집할 수 없고 삭제된 운동은 읽기 전용이다(IA 2.1절).
          void navigate(`/exercises/${exercise.id}`, { replace: true });
        } else {
          setState({ status: 'ready', exercise });
        }
      },
      (error: unknown) => {
        console.error('[exercises] 편집할 운동 조회 실패', error);
        if (active) setState({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [exercises, exerciseId, navigate, attempt]);

  if (state.status === 'ready') return <ExerciseForm exercise={state.exercise} />;
  return (
    <section data-screen="S-04">
      <PageHeader title="운동 편집" onBack={onBack} />
      <LoadingRegion loading={state.status === 'loading'}>
        {state.status === 'error' && (
          <EmptyState
            variant="error"
            action={{
              label: '다시 시도',
              onClick: () => {
                setState({ status: 'loading' });
                setAttempt((n) => n + 1);
              },
            }}
          />
        )}
      </LoadingRegion>
    </section>
  );
}

/** 기록 유형 잠금 상태(T3 8.4·8.7절). 확인 중·확인 실패는 안전하게 잠긴 것으로 둔다 */
type LockState = 'checking' | 'locked' | 'unlocked' | 'unknown';

function ExerciseForm({ exercise }: { exercise?: Exercise }) {
  const isEdit = exercise !== undefined;
  const { exercises } = useRepositories();
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const nameCounterId = useId();
  const form = useForm<ExerciseFormValues, unknown, ExerciseFormOutput>({
    resolver: zodResolver(ExerciseFormSchema),
    defaultValues: exercise ? toValues(exercise) : EMPTY_VALUES,
    reValidateMode: 'onChange',
  });
  const { control, formState } = form;
  const name = useWatch({ control, name: 'name' });
  const primaryMuscle = useWatch({ control, name: 'primaryMuscle' });
  const trackingTypeValue = useWatch({ control, name: 'trackingType' });

  // 저장·삭제가 끝나 화면을 떠날 때는 변경 확인을 건너뛴다. 막기 조건이 풀린 뒤 이동하도록 Effect에서 이동한다.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const dirty = formState.isDirty && leave === null;
  const blocker = useUnsavedChangesBlocker(dirty);
  useEffect(() => {
    leave?.();
  }, [leave]);
  const leaveWith = (go: () => void) => setLeave(() => go);

  // 브라우저 닫기·새로고침은 기본 경고(T3 6.5절)
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const [lock, setLock] = useState<LockState>(isEdit ? 'checking' : 'unlocked');
  const [lockAttempt, setLockAttempt] = useState(0);
  useEffect(() => {
    if (!exercise) return;
    let active = true;
    exercises.isTrackingTypeLocked(exercise.id).then(
      (locked) => active && setLock(locked ? 'locked' : 'unlocked'),
      (error: unknown) => {
        console.error('[exercises] 기록 유형 잠금 조회 실패', error);
        if (active) setLock('unknown');
      },
    );
    return () => {
      active = false;
    };
  }, [exercises, exercise, lockAttempt]);

  // 이 운동의 세트가 있으면 주 부위 칩 아래에 통계 영향 안내를 둔다(T3 7.2절).
  const [hasSets, setHasSets] = useState(false);
  useEffect(() => {
    if (!exercise) return;
    let active = true;
    exercises.getUsage(exercise.id).then(
      (usage) => active && setHasSets(usage.setCount > 0),
      (error: unknown) => console.error('[exercises] 사용 현황 조회 실패', error),
    );
    return () => {
      active = false;
    };
  }, [exercises, exercise]);

  const [secondaryNotice, showSecondaryNotice] = useNotice();
  const [trackingNotice, showTrackingNotice] = useNotice();
  const trackingTouched = useRef(false);

  const duplicateTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const timer = duplicateTimer;
    return () => clearTimeout(timer.current);
  }, []);

  const checkNameOnBlur = () => {
    const value = form.getValues('name');
    const error = exerciseNameError(value);
    if (error === M.nameRequired) {
      form.setError('name', { type: 'required', message: error });
      return;
    }
    if (error) return; // 길이 초과는 카운터로 알리고 저장할 때 오류로 보인다.
    clearTimeout(duplicateTimer.current);
    duplicateTimer.current = setTimeout(() => {
      const key = normalizeName(sanitizeExerciseName(value));
      exercises.list().then(
        (all) => {
          const duplicate = all.find((e) => e.id !== exercise?.id && normalizeName(e.name) === key);
          if (duplicate && form.getValues('name') === value) {
            form.setError('name', { type: 'duplicate', message: M.duplicateName(duplicate.name) });
          }
        },
        // 조회 실패는 넘어간다. 저장할 때 Repository가 다시 검사한다(T3 6.5절).
        (error: unknown) => console.error('[exercises] 이름 중복 조회 실패', error),
      );
    }, DUPLICATE_CHECK_DELAY_MS);
  };

  const selectPrimary = (next: MuscleGroup, onChange: (value: MuscleGroup) => void) => {
    onChange(next);
    const secondary = form.getValues('secondaryMuscles');
    if (secondary.includes(next)) {
      form.setValue(
        'secondaryMuscles',
        secondary.filter((m) => m !== next),
        { shouldDirty: true },
      );
      showSecondaryNotice(T.secondaryRemoved);
    }
    // 추가 화면에서 유산소를 고르면 기록 유형을 시간으로 제안한다(T3 8.5절).
    if (
      !isEdit &&
      next === 'CARDIO' &&
      !trackingTouched.current &&
      form.getValues('trackingType') !== 'DURATION'
    ) {
      form.setValue('trackingType', 'DURATION', { shouldDirty: true });
      showTrackingNotice(T.cardioSuggested);
    }
  };

  async function save(values: ExerciseFormOutput): Promise<void> {
    let saved: Exercise;
    try {
      saved = await exercises.save({ ...values, id: exercise?.id });
    } catch (error) {
      if (error instanceof DuplicateExerciseNameError) {
        form.setError('name', { type: 'duplicate', message: error.message }, { shouldFocus: true });
      } else if (error instanceof TrackingTypeLockedError && exercise) {
        // 편집 화면을 연 뒤 참조가 생겼다. 다른 필드 변경은 두고 유형만 되돌린다(T3 8.7절).
        setLock('locked');
        form.setValue('trackingType', exercise.trackingType, { shouldDirty: true });
      } else if (error instanceof ExerciseNotFoundError && isEdit) {
        notify.error(T.alreadyDeleted);
        leaveWith(() => void navigate('/exercises', { replace: true }));
      } else {
        notifySaveFailure(error, {
          onRetry: () => form.handleSubmit(save)(),
          onOpenSettings: () => void navigate('/settings'),
        });
      }
      return;
    }
    leaveWith(() => {
      onBack?.();
      if (!isEdit) {
        notify.success(T.added(saved.name), {
          action: { label: T.view, onClick: () => void navigate(`/exercises/${saved.id}`) },
        });
      }
    });
  }
  const submit = form.handleSubmit(save);

  const nameLength = exerciseNameLength(sanitizeExerciseName(name));
  const nameMax = TEXT_LIMITS.exerciseName.max;
  const trackingDisabled = lock !== 'unlocked';
  const collapsed = lock === 'locked' || lock === 'unknown';

  return (
    <section data-screen="S-04" className="flex min-h-svh flex-col">
      <PageHeader
        title={isEdit ? '운동 편집' : '운동 추가'}
        onBack={onBack}
        actions={
          exercise && (
            <DeleteMenu
              exercise={exercise}
              onDeleted={() => leaveWith(() => void navigate('/exercises', { replace: true }))}
            />
          )
        }
      />
      <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
        <div className="flex flex-col gap-6 px-4 py-4">
          <ExerciseThumb
            className="size-24 self-center"
            exercise={{
              id: exercise?.id ?? '',
              name: name || '새 운동',
              isCustom: true,
              primaryMuscle: primaryMuscle === '' ? 'FULL_BODY' : primaryMuscle,
              trackingType: trackingTypeValue,
            }}
          />
          <Field label="운동 이름" required htmlFor="exercise-name">
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState }) => (
                <>
                  <div className="flex items-center gap-2">
                    <Input
                      ref={field.ref}
                      id="exercise-name"
                      name={field.name}
                      value={field.value}
                      placeholder="예: 케이블 Y 레이즈"
                      autoFocus={!isEdit}
                      autoComplete="off"
                      aria-invalid={fieldState.error ? true : undefined}
                      aria-describedby={
                        fieldState.error ? `${nameCounterId} ${nameCounterId}-error` : nameCounterId
                      }
                      onChange={(event) => {
                        // 값을 고치면 오류가 사라진다(T3 6.2.2절). 저장 뒤에는 RHF가 다시 검사한다.
                        form.clearErrors('name');
                        field.onChange(event);
                      }}
                      onBlur={() => {
                        field.onBlur();
                        checkNameOnBlur();
                      }}
                    />
                    <span
                      id={nameCounterId}
                      className={cn(
                        'shrink-0 text-sm tabular-nums',
                        nameLength > nameMax ? 'text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      {nameLength}/{nameMax}
                    </span>
                  </div>
                  <FieldError id={`${nameCounterId}-error`} message={fieldState.error?.message} />
                </>
              )}
            />
          </Field>

          <Field label="주 부위" required>
            <Controller
              control={control}
              name="primaryMuscle"
              render={({ field, fieldState }) => (
                <div ref={(el) => field.ref(chipGroupFocusTarget(el))}>
                  <FilterChipGroup
                    type="single"
                    label="주 부위"
                    options={MUSCLE_OPTIONS}
                    value={field.value}
                    onChange={(value) => selectPrimary(value as MuscleGroup, field.onChange)}
                    error={fieldState.error?.message}
                    description={hasSets ? T.primaryAffectsStats : undefined}
                  />
                </div>
              )}
            />
          </Field>

          <Field label="보조 부위" hint={`선택, 최대 ${MAX_SECONDARY_MUSCLES}개`}>
            <Controller
              control={control}
              name="secondaryMuscles"
              render={({ field, fieldState }) => {
                const full = field.value.length >= MAX_SECONDARY_MUSCLES;
                return (
                  <div ref={(el) => field.ref(chipGroupFocusTarget(el))}>
                    <FilterChipGroup
                      label="보조 부위"
                      options={MUSCLE_OPTIONS.map((option) => ({
                        ...option,
                        disabled:
                          option.value === primaryMuscle ||
                          (full && !field.value.includes(option.value)),
                      }))}
                      value={field.value}
                      onChange={(values) => field.onChange(values as MuscleGroup[])}
                      error={fieldState.error?.message}
                      description={secondaryNotice ?? (full ? T.secondaryMax : undefined)}
                    />
                  </div>
                );
              }}
            />
          </Field>

          <Field label="장비" required>
            <Controller
              control={control}
              name="equipment"
              render={({ field, fieldState }) => (
                <div ref={(el) => field.ref(chipGroupFocusTarget(el))}>
                  <FilterChipGroup
                    type="single"
                    label="장비"
                    options={EQUIPMENT_OPTIONS}
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                </div>
              )}
            />
          </Field>

          <Controller
            control={control}
            name="trackingType"
            render={({ field }) => (
              <TrackingTypeField
                value={field.value}
                onChange={(value) => {
                  trackingTouched.current = true;
                  field.onChange(value);
                }}
                disabled={trackingDisabled}
                collapsed={collapsed}
                lock={lock}
                onRetryLock={() => {
                  setLock('checking');
                  setLockAttempt((n) => n + 1);
                }}
                notice={trackingNotice}
              />
            )}
          />
        </div>

        <div className="sticky bottom-0 mt-auto border-t bg-background px-4 pt-3 pb-[calc(var(--fp-safe-bottom)+0.75rem)]">
          <BusyButton
            type="submit"
            busy={formState.isSubmitting}
            className="touch-target-lg w-full font-semibold"
          >
            저장
          </BusyButton>
        </div>
      </form>
      <DiscardChangesDialog blocker={blocker} />
    </section>
  );
}

function DeleteMenu({ exercise, onDeleted }: { exercise: Exercise; onDeleted: () => void }) {
  const { requestDelete, dialog } = useExerciseDelete(exercise, onDeleted);
  return (
    <>
      <ExerciseMoreMenu onDelete={() => void requestDelete()} />
      {dialog}
    </>
  );
}

function Field({
  label,
  required = false,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  const Label = htmlFor ? 'label' : 'p';
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label {...(htmlFor ? { htmlFor } : {})} className="text-sm font-medium">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-destructive">
            *
          </span>
        )}
        {hint && <span className="ml-1 font-normal text-muted-foreground">({hint})</span>}
      </Label>
      {children}
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="flex items-center gap-1 text-sm text-destructive">
      <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
      {message}
    </p>
  );
}

/** 기록 유형 라디오 카드 (T3 8.2·8.3절) */
function TrackingTypeField({
  value,
  onChange,
  disabled,
  collapsed,
  lock,
  onRetryLock,
  notice,
}: {
  value: TrackingType;
  onChange: (value: TrackingType) => void;
  disabled: boolean;
  collapsed: boolean;
  lock: LockState;
  onRetryLock: () => void;
  notice?: string;
}) {
  const id = useId();
  const lockId = `${id}-lock`;
  const showLock = lock === 'locked' || lock === 'unknown';

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p id={`${id}-label`} className="text-sm font-medium">
        기록 유형
      </p>
      {showLock && (
        <p id={lockId} className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {lock === 'locked' ? (
            T.trackingLocked
          ) : (
            <span className="flex flex-wrap gap-x-1">
              <span>{T.trackingLockUnknown}</span>
              <button
                type="button"
                className="font-medium text-primary underline"
                onClick={onRetryLock}
              >
                다시 시도
              </button>
            </span>
          )}
        </p>
      )}
      <RadioGroup
        aria-labelledby={`${id}-label`}
        aria-describedby={showLock ? lockId : undefined}
        value={value}
        onValueChange={(next) => onChange(next as TrackingType)}
        disabled={disabled}
      >
        {TRACKING_TYPES.map((type) => {
          const itemId = `${id}-${type}`;
          const { description, example } = TRACKING_TYPE_DESCRIPTIONS[type];
          return (
            <label
              key={type}
              htmlFor={itemId}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-3',
                value === type && 'border-2 border-primary',
                disabled ? 'opacity-60' : 'cursor-pointer hover:bg-accent',
              )}
            >
              <RadioGroupItem
                id={itemId}
                value={type}
                aria-labelledby={`${itemId}-title`}
                aria-describedby={collapsed ? undefined : `${itemId}-description`}
                className="mt-0.5"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span id={`${itemId}-title`} className="font-medium">
                  {TRACKING_TYPE_LABELS[type]}
                </span>
                {!collapsed && (
                  <span
                    id={`${itemId}-description`}
                    className="flex flex-col gap-0.5 text-sm text-muted-foreground"
                  >
                    <span>{description}</span>
                    {type === 'REPS_ONLY' && <span className="text-xs">{T.weightedHint}</span>}
                    <span>{example}</span>
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </RadioGroup>
      <p className="text-sm text-muted-foreground">{T.noDistance}</p>
      <p aria-live="polite" className="text-sm text-info">
        {notice}
      </p>
    </div>
  );
}
