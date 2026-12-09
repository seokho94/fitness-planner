import { zodResolver } from '@hookform/resolvers/zod';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRightIcon, CircleAlertIcon, EllipsisVerticalIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { bodyFatMassKg } from '@/domain/calc';
import { MIN_MEASURED_ON, RANGES, TEXT_LIMITS, type NumberRange } from '@/domain/constants';
import { isLocalDate } from '@/domain/date';
import { BodyMeasurementNotFoundError, DuplicateMeasuredOnError } from '@/domain/errors';
import { formatBodyFatPercent, formatBodyKg } from '@/domain/format';
import {
  bodyMeasurementFormSchema,
  type BodyMeasurementFormValues,
  type BodyMeasurementInput,
} from '@/domain/schemas/bodyMeasurementForm';
import type { BodyMeasurement, LocalDate, UUID } from '@/domain/types';
import { useRepositories } from '@/state/useRepositories';
import {
  BusyButton,
  ConfirmDialog,
  EmptyState,
  LoadingRegion,
  notify,
  notifySaveFailure,
  NUMBER_STEPPER_PRESETS,
  NumberStepper,
} from '@/ui/components/common';
import { roundTo } from '@/ui/components/common/stepper';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/components/ui/dropdown-menu';
import { Input } from '@/ui/components/ui/input';
import { cn } from '@/ui/lib/utils';
import { PageHeader } from '../../layout/PageHeader';
import { DiscardChangesDialog } from '../../navigation/DiscardChangesDialog';
import { hasAppHistory, useHeaderBack } from '../../navigation/useBackNavigation';
import { useUnsavedChangesBlocker } from '../../navigation/useUnsavedChangesBlocker';
import { useToday } from '../home/useToday';
import { BODY_TEXTS as T } from './bodyTexts';
import { useBodyMeasurementDelete } from './useBodyMeasurementDelete';

type NumberField = 'weightKg' | 'bodyFatPercent' | 'skeletalMuscleKg';

/** 화면 입력 자릿수 (T8 2.1절). 저장 자릿수보다 좁다 */
const INPUT_PRECISION = 1;
/** 최근 기록이 없을 때 빈 칸에서 `-`/`+`를 시작할 값 (T8 2.1절) */
const FALLBACK_START: Record<NumberField, number> = {
  weightKg: 70,
  bodyFatPercent: 20,
  skeletalMuscleKg: 30,
};

function toValues(m: BodyMeasurement): BodyMeasurementFormValues {
  return {
    measuredOn: m.measuredOn,
    weightKg: m.weightKg,
    bodyFatPercent: m.bodyFatPercent,
    skeletalMuscleKg: m.skeletalMuscleKg,
    note: m.note,
  };
}

const FIELDS = ['measuredOn', 'weightKg', 'bodyFatPercent', 'skeletalMuscleKg', 'note'] as const;

function sameValues(a: BodyMeasurementFormValues, b: BodyMeasurementFormValues): boolean {
  return FIELDS.every((key) => a[key] === b[key]);
}

function inRange(value: number | null, range: NumberRange): value is number {
  return value !== null && value >= range.min && value <= range.max;
}

/** 스테퍼를 감싼 요소로 포커스를 옮길 때 입력칸을 고른다(RHF 첫 오류 필드 포커스, IA 5.5절) */
function stepperFocusTarget(element: HTMLElement | null) {
  if (!element) return null;
  return { focus: () => element.querySelector<HTMLInputElement>('input')?.focus() };
}

/** S-15 체성분 입력 `/body/new`, 측정 수정 `/body/:measurementId/edit` (T8 5.2절) */
export function BodyMeasurementFormPage() {
  const { measurementId } = useParams();
  if (measurementId === undefined) return <BodyMeasurementForm />;
  return <BodyMeasurementEditLoader key={measurementId} measurementId={measurementId} />;
}

type LoadState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; measurement: BodyMeasurement };

/** 수정할 기록을 한 번 읽는다. 없거나 삭제된 기록이면 `/body`로 replace한다(T8 5.2절) */
function BodyMeasurementEditLoader({ measurementId }: { measurementId: UUID }) {
  const { bodyMeasurements } = useRepositories();
  const navigate = useNavigate();
  const onBack = useHeaderBack();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    bodyMeasurements.getById(measurementId, { includeDeleted: true }).then(
      (measurement) => {
        if (!active) return;
        if (!measurement || measurement.deletedAt !== null) {
          notify.info(T.deletedRecord);
          void navigate('/body', { replace: true });
        } else {
          setState({ status: 'ready', measurement });
        }
      },
      (error: unknown) => {
        console.error('[body] 수정할 측정 기록 조회 실패', error);
        if (active) setState({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [bodyMeasurements, measurementId, navigate, attempt]);

  if (state.status === 'ready') return <BodyMeasurementForm measurement={state.measurement} />;
  return (
    <section data-screen="S-15">
      <PageHeader title={T.editTitle} onBack={onBack} />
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

/** 항목별 가장 최근 값. placeholder와 빈 칸 스테퍼 시작값에 쓴다(T8 2.1절) */
type RecentValues = Partial<Record<NumberField, number>>;

function useRecentValues(): RecentValues {
  const { bodyMeasurements } = useRepositories();
  return (
    useLiveQuery(async () => {
      const recent: RecentValues = {};
      const rows = await bodyMeasurements.list(); // measuredOn 오름차순
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        const row = rows[i];
        recent.weightKg ??= row.weightKg;
        if (row.bodyFatPercent !== null) recent.bodyFatPercent ??= row.bodyFatPercent;
        if (row.skeletalMuscleKg !== null) recent.skeletalMuscleKg ??= row.skeletalMuscleKg;
      }
      return recent;
    }, [bodyMeasurements]) ?? {}
  );
}

/** 그 날짜의 살아 있는 기록. 조회 중이면 `undefined`, 없으면 `null` (T8 3.1절 V-4) */
function useSameDayMeasurement(measuredOn: string): BodyMeasurement | null | undefined {
  const { bodyMeasurements } = useRepositories();
  return useLiveQuery(
    async () =>
      isLocalDate(measuredOn) ? ((await bodyMeasurements.getByDate(measuredOn)) ?? null) : null,
    [bodyMeasurements, measuredOn],
  );
}

interface OverwriteRequest {
  existing: BodyMeasurement;
  input: BodyMeasurementInput;
}

function BodyMeasurementForm({ measurement }: { measurement?: BodyMeasurement }) {
  const isEdit = measurement !== undefined;
  const { bodyMeasurements } = useRepositories();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fromHome = searchParams.get('from') === 'home';
  const onBack = useHeaderBack();
  const today = useToday();
  const noteCounterId = useId();

  const schema = useMemo(() => bodyMeasurementFormSchema(today), [today]);
  const [defaults] = useState<BodyMeasurementFormValues>(() =>
    measurement
      ? toValues(measurement)
      : {
          measuredOn: today,
          weightKg: null,
          bodyFatPercent: null,
          skeletalMuscleKg: null,
          note: '',
        },
  );
  const form = useForm<BodyMeasurementFormValues, unknown, BodyMeasurementInput>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
    mode: 'onChange',
  });
  const { control, formState } = form;
  const values = useWatch({ control }) as BodyMeasurementFormValues;
  const { measuredOn, weightKg, bodyFatPercent, note } = values;
  const recent = useRecentValues();
  const sameDay = useSameDayMeasurement(measuredOn);
  const conflict = sameDay && sameDay.id !== measurement?.id ? sameDay : null;

  // 저장·삭제가 끝나 화면을 떠날 때는 변경 확인을 건너뛴다. 막기 조건이 풀린 뒤 이동하도록 Effect에서 이동한다.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  // RHF isDirty는 비동기 검증이 끝난 뒤에 바뀌므로, 입력 직후 이동도 막도록 값을 직접 비교한다.
  const dirty = !sameValues(values, defaults) && leave === null;
  const blocker = useUnsavedChangesBlocker(dirty);
  useEffect(() => {
    leave?.();
  }, [leave]);
  const leaveWith = (go: () => void) => setLeave(() => go);

  // 브라우저 닫기·새로고침은 기본 경고
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // 새 측정은 체중 입력칸에 자동 포커스 (T8 5.2절 #3)
  useEffect(() => {
    if (!isEdit) form.setFocus('weightKg');
  }, [form, isEdit]);

  /** 저장 후: `from=home`이면 홈, 아니면 S-14(기록이 있으면 navigate(-1)로 URL 상태 유지) (T8 5.2절 #8) */
  const goAfterSave = () => {
    if (!fromHome) onBack?.();
    else if (hasAppHistory(location)) void navigate(-1);
    else void navigate('/', { replace: true });
  };

  const [overwrite, setOverwrite] = useState<OverwriteRequest | null>(null);

  const showDateTaken = (date: LocalDate) =>
    form.setError(
      'measuredOn',
      { type: 'duplicate', message: T.dateTaken(date) },
      { shouldFocus: true },
    );

  async function save(input: BodyMeasurementInput): Promise<void> {
    if (measurement) {
      // 바꾼 값이 없으면 쓰지 않고 돌아간다(updatedAt 갱신 없음, T8 5.2절 변형 B).
      if (sameValues(input, toValues(measurement))) {
        leaveWith(goAfterSave);
        return;
      }
      try {
        await bodyMeasurements.save(input, { id: measurement.id });
      } catch (error) {
        if (error instanceof DuplicateMeasuredOnError) {
          showDateTaken(input.measuredOn);
        } else if (error instanceof BodyMeasurementNotFoundError) {
          notify.error(T.deletedRecord);
          leaveWith(() => void navigate('/body', { replace: true }));
        } else {
          notifySaveFailure(error, {
            onRetry: () => form.handleSubmit(save)(),
            onOpenSettings: () => void navigate('/settings'),
          });
        }
        return;
      }
      leaveWith(goAfterSave);
      return;
    }

    try {
      const existing = await bodyMeasurements.getByDate(input.measuredOn);
      if (existing) {
        setOverwrite({ existing, input });
        return;
      }
      await bodyMeasurements.save(input);
    } catch (error) {
      // 저장 직전 다른 경로로 같은 날짜 기록이 생김(T8 3.1절): 덮어쓰기 확인을 띄운다.
      const existing =
        error instanceof DuplicateMeasuredOnError
          ? await bodyMeasurements.getByDate(input.measuredOn).catch(() => undefined)
          : undefined;
      if (existing) {
        setOverwrite({ existing, input });
      } else {
        notifySaveFailure(error, {
          onRetry: () => form.handleSubmit(save)(),
          onOpenSettings: () => void navigate('/settings'),
        });
      }
      return;
    }
    leaveWith(goAfterSave);
  }
  const submit = form.handleSubmit(save);

  const undoOverwrite = async (previous: BodyMeasurement): Promise<void> => {
    try {
      await bodyMeasurements.save(previous, { id: previous.id });
    } catch (error) {
      console.error(error);
      notify.error(T.undoFailed);
    }
  };

  const confirmOverwrite = async () => {
    if (!overwrite) return;
    const { existing, input } = overwrite;
    await bodyMeasurements.save(input, { overwrite: true });
    leaveWith(goAfterSave);
    notify.undoable(T.overwritten(existing.measuredOn), () => undoOverwrite(existing));
  };

  const { requestDelete, dialog: deleteDialog } = useBodyMeasurementDelete(() =>
    leaveWith(() => void navigate('/body', { replace: true })),
  );

  /** 체중·체지방률이 바뀌면 골격근량 교차 검증(V-9·V-10)을 다시 한다 */
  const revalidateMuscle = () => {
    if (form.getValues('skeletalMuscleKg') !== null) void form.trigger('skeletalMuscleKg');
  };

  const fatMass =
    inRange(weightKg, RANGES.weightKg) && inRange(bodyFatPercent, RANGES.bodyFatPercent)
      ? bodyFatMassKg({ weightKg, bodyFatPercent })
      : null;

  const renderStepper = (
    name: NumberField,
    props: {
      label: string;
      preset: (typeof NUMBER_STEPPER_PRESETS)['bodyWeight' | 'bodyFatPercent' | 'skeletalMuscle'];
      required: boolean;
      format: (value: number) => string;
      afterChange?: () => void;
    },
  ) => (
    <Field label={props.label} required={props.required} htmlFor={`body-${name}`}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <div ref={(el) => field.ref(stepperFocusTarget(el))}>
            <NumberStepper
              {...props.preset}
              id={`body-${name}`}
              label={props.label}
              value={field.value}
              onChange={(next) => {
                // 가져온 72.35는 72.4로 보인다. 같은 값을 다시 확정한 것은 바꾼 것으로 보지 않는다(T8 2.1절).
                const current = field.value;
                if (next !== null && current !== null && next === roundTo(current, INPUT_PRECISION))
                  return;
                field.onChange(next);
                props.afterChange?.();
              }}
              allowEmpty
              clamp={false}
              placeholder={recent[name] === undefined ? undefined : props.format(recent[name])}
              emptyStart={recent[name] ?? FALLBACK_START[name]}
              error={fieldState.error?.message}
            />
          </div>
        )}
      />
    </Field>
  );

  const measuredOnError =
    formState.errors.measuredOn?.message ??
    (isEdit && conflict ? T.dateTaken(conflict.measuredOn) : undefined);
  const noteMax = TEXT_LIMITS.measurementNote.max;

  return (
    <section data-screen="S-15" className="flex min-h-svh flex-col">
      <PageHeader
        title={isEdit ? T.editTitle : T.newTitle}
        onBack={onBack}
        actions={measurement && <MoreMenu onDelete={() => requestDelete(measurement)} />}
      />
      <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
        <div className="flex flex-col gap-6 px-4 py-4">
          <Field label={T.measuredOn} htmlFor="body-measuredOn">
            <Controller
              control={control}
              name="measuredOn"
              render={({ field }) => (
                <Input
                  ref={field.ref}
                  id="body-measuredOn"
                  type="date"
                  name={field.name}
                  value={field.value}
                  min={MIN_MEASURED_ON}
                  max={today}
                  required
                  aria-invalid={measuredOnError ? true : undefined}
                  aria-describedby={measuredOnError ? 'body-measuredOn-error' : undefined}
                  onChange={(event) => field.onChange(event.target.value)}
                  onBlur={field.onBlur}
                />
              )}
            />
            <FieldError id="body-measuredOn-error" message={measuredOnError} />
            {!isEdit && conflict && (
              <div className="flex flex-col items-start gap-1">
                <p className="flex items-center gap-1 text-sm text-warning">
                  <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
                  {T.dateExists(conflict.measuredOn)}
                </p>
                <button
                  type="button"
                  className="flex touch-target items-center gap-0.5 text-sm font-medium text-primary"
                  onClick={() =>
                    void navigate(`/body/${conflict.id}/edit${fromHome ? '?from=home' : ''}`, {
                      replace: true,
                    })
                  }
                >
                  {T.editExisting}
                  <ChevronRightIcon aria-hidden="true" className="size-4" />
                </button>
              </div>
            )}
          </Field>

          {renderStepper('weightKg', {
            label: T.weight,
            preset: NUMBER_STEPPER_PRESETS.bodyWeight,
            required: true,
            format: (v) => String(roundTo(v, INPUT_PRECISION)),
            afterChange: revalidateMuscle,
          })}
          {renderStepper('bodyFatPercent', {
            label: T.bodyFatPercent,
            preset: NUMBER_STEPPER_PRESETS.bodyFatPercent,
            required: false,
            format: (v) => String(roundTo(v, INPUT_PRECISION)),
            afterChange: revalidateMuscle,
          })}
          {renderStepper('skeletalMuscleKg', {
            label: T.skeletalMuscle,
            preset: NUMBER_STEPPER_PRESETS.skeletalMuscle,
            required: false,
            format: (v) => String(roundTo(v, INPUT_PRECISION)),
          })}

          {fatMass !== null && (
            <p aria-live="polite" className="flex items-baseline gap-2 text-sm">
              <span className="font-medium">{T.bodyFatMass}</span>
              <span className="tabular-nums">{formatBodyKg(fatMass)}</span>
              <span className="text-muted-foreground">{T.autoCalculated}</span>
            </p>
          )}

          <Field label={T.note} required={false} htmlFor="body-note">
            <Controller
              control={control}
              name="note"
              render={({ field }) => (
                <Input
                  ref={field.ref}
                  id="body-note"
                  name={field.name}
                  value={field.value}
                  maxLength={noteMax}
                  placeholder={T.notePlaceholder}
                  autoComplete="off"
                  aria-describedby={noteCounterId}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <span
              id={noteCounterId}
              className="self-end text-sm text-muted-foreground tabular-nums"
            >
              {note.length}/{noteMax}
            </span>
          </Field>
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

      <ConfirmDialog
        open={overwrite !== null}
        onOpenChange={(open) => {
          if (!open) setOverwrite(null);
        }}
        title={overwrite ? T.overwriteTitle(overwrite.existing.measuredOn) : ''}
        description={T.overwriteDescription}
        confirmLabel={T.overwriteConfirm}
        onConfirm={confirmOverwrite}
      >
        {overwrite && <OverwriteDiff existing={overwrite.existing} input={overwrite.input} />}
      </ConfirmDialog>
      {deleteDialog}
      <DiscardChangesDialog blocker={blocker} />
    </section>
  );
}

/** 덮어쓰기 확인의 기존 값 → 새 값. 같은 항목은 빼고, 비운 값은 `비움` (T8 5.3절) */
function OverwriteDiff({
  existing,
  input,
}: {
  existing: BodyMeasurement;
  input: BodyMeasurementInput;
}) {
  const rows: { label: string; from: string; to: string }[] = [];
  const add = (
    label: string,
    from: number | null,
    to: number | null,
    format: (v: number | null) => string,
  ) => {
    if (from !== to)
      rows.push({ label, from: format(from), to: to === null ? T.cleared : format(to) });
  };
  add(T.weight, existing.weightKg, input.weightKg, formatBodyKg);
  add(T.bodyFatPercent, existing.bodyFatPercent, input.bodyFatPercent, formatBodyFatPercent);
  add(T.skeletalMuscle, existing.skeletalMuscleKg, input.skeletalMuscleKg, formatBodyKg);
  const noteChanged = existing.note !== input.note;
  if (rows.length === 0 && !noteChanged) return null;
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {rows.map((row) => (
        <li key={row.label} className="tabular-nums">
          {`${row.label} ${row.from} → ${row.to}`}
        </li>
      ))}
      {noteChanged && <li>{T.note}</li>}
    </ul>
  );
}

function MoreMenu({ onDelete }: { onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="더보기"
        className="flex touch-target items-center justify-center rounded-md"
      >
        <EllipsisVerticalIcon aria-hidden="true" className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2Icon aria-hidden="true" />
          삭제
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Field({
  label,
  required,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {required !== undefined && (
          <span
            className={cn(
              'ml-1 font-normal',
              required ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            ({required ? T.required : T.optional})
          </span>
        )}
      </label>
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
