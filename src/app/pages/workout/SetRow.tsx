import { CheckIcon, CircleAlertIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useState } from 'react';
import { RPE_STEP } from '@/domain/constants';
import type { TrackingType } from '@/domain/enums';
import { formatRpe } from '@/domain/format';
import type { WorkoutSet } from '@/domain/types';
import {
  classifySaveError,
  notifySaveFailure,
  NUMBER_STEPPER_PRESETS,
  NumberStepper,
  OPEN_SETTINGS_LABEL,
  SAVE_FAILURE_MESSAGES,
  type SaveFailureKind,
} from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { ItemMenu } from '../routines/ItemMenu';
import type { PreviousCell } from './previousFormat';
import {
  completionDraft,
  MISSING_VALUE_MESSAGES,
  normalizeSetValue,
  setFieldsOf,
  type SetValueField,
  type SetValues,
} from './setValues';
import { SetValueInput } from './SetValueInput';
import { WORKOUT_TEXTS } from './workoutTexts';

/** 행에서 바로 저장하는 값. 세트 값 칸과 RPE(T6 5.1절) */
type RowField = SetValueField | 'rpe';
type RowValues = Partial<Record<RowField, number | null>>;

/** 저장 중이거나 저장에 실패한 입력 값. 그 사이 DB 값이 바뀌면(`updatedAt`) DB 값을 따른다. */
interface PendingValue {
  value: number | null;
  /** 입력할 때의 `set.updatedAt` */
  base: string;
}

interface Failure {
  kind: SaveFailureKind;
  /** 그 행의 마지막 변경 */
  retry: () => Promise<unknown>;
}

export interface SetRowProps {
  set: WorkoutSet;
  exerciseName: string;
  trackingType: TrackingType;
  /** 같은 순번의 이전 기록 지난 열 (T6 4.5.3절) */
  previous: PreviousCell;
  /** 같은 순번의 이전 기록 값 중 입력 규칙 범위 안의 값 (T6 4.5절) */
  placeholders: Partial<Record<SetValueField, number>>;
  /** 행 그리드 열. 블록 머리줄과 같다 */
  gridClassName: string;
  onUpdate: (patch: RowValues) => Promise<unknown>;
  onComplete: (values: Partial<SetValues>) => Promise<unknown>;
  onUncomplete: () => Promise<unknown>;
  onRemove: () => void;
  /** 저장 실패 표시가 생기거나 사라질 때 (IA 5.5절, 종료 막기) */
  onFailureChange: (failed: boolean) => void;
  onOpenSettings: () => void;
}

/**
 * 세트 행 (T6 2.3절, 4.3절). 값은 바꾸는 즉시 저장하고, 화면은 DB 값을 따른다.
 * 저장에 실패하면 입력 값을 유지한 채 `! 저장 안 됨`과 `재시도`를 보여 준다.
 */
export function SetRow({
  set,
  exerciseName,
  trackingType,
  previous,
  placeholders,
  gridClassName,
  onUpdate,
  onComplete,
  onUncomplete,
  onRemove,
  onFailureChange,
  onOpenSettings,
}: SetRowProps) {
  const fields = setFieldsOf(trackingType);
  const number = set.setOrder + 1;
  const rowLabel = `${exerciseName} ${number}세트`;
  const messageId = useId();
  const inputIds = useId();
  const [pending, setPending] = useState<Partial<Record<RowField, PendingValue>>>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [missing, setMissing] = useState<SetValueField[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rpeOpen, setRpeOpen] = useState(false);

  // 실패 상태를 페이지에 알린다. 행이 사라지면(삭제) 실패도 함께 사라진다.
  const failed = failure !== null;
  const reportFailure = useEffectEvent(onFailureChange);
  useEffect(() => {
    reportFailure(failed);
  }, [failed]);
  useEffect(() => () => reportFailure(false), []);

  const shown = (field: RowField): number | null => {
    const entry = pending[field];
    return entry && (failed || entry.base === set.updatedAt) ? entry.value : set[field];
  };
  const shownValues: SetValues = {
    weight: shown('weight'),
    reps: shown('reps'),
    durationSec: shown('durationSec'),
  };

  const run = async (save: () => Promise<unknown>): Promise<boolean> => {
    try {
      await save();
      setFailure(null);
      return true;
    } catch (error) {
      const kind = classifySaveError(error);
      notifySaveFailure(error, { onOpenSettings });
      if (kind === 'domain') {
        // 규칙 위반(세션이 끝남, 범위 밖 등)은 다시 시도해도 같다. DB 값으로 되돌린다.
        setPending({});
        setFailure(null);
      } else {
        setFailure({ kind, retry: save });
      }
      return false;
    }
  };

  const remember = (values: RowValues) => {
    setPending((prev) => {
      const next = { ...prev };
      for (const [field, value] of Object.entries(values) as [RowField, number | null][]) {
        next[field] = { value, base: set.updatedAt };
      }
      return next;
    });
  };

  const change = (field: SetValueField, raw: number | null) => {
    const value = normalizeSetValue(field, raw);
    setNotice(null);
    if (set.isCompleted && value === null) {
      // 완료한 세트는 필수 칸을 비울 수 없다. 저장하지 않고 DB 값을 그대로 보여 준다(T6 4.3.2절).
      setNotice(WORKOUT_TEXTS.cannotClearCompleted);
      return;
    }
    if (value !== null) setMissing((prev) => prev.filter((f) => f !== field));
    remember({ [field]: value });
    void run(() => onUpdate({ [field]: value }));
  };

  // RPE는 선택 입력이라 완료 여부와 관계없이 비울 수 있다. 직접 입력은 0.5 단위로 맞춘다(T6 5.1절).
  const changeRpe = (raw: number | null) => {
    const value = raw === null ? null : Math.round(raw / RPE_STEP) * RPE_STEP;
    setNotice(null);
    remember({ rpe: value });
    void run(() => onUpdate({ rpe: value }));
  };
  const rpe = shown('rpe');
  // 메뉴에서 RPE 줄을 열면 그 입력칸으로 포커스를 옮긴다.
  useEffect(() => {
    if (rpeOpen) document.getElementById(`${inputIds}-rpe`)?.focus();
  }, [rpeOpen, inputIds]);

  // 지난 열을 누르면 이전 값을 입력칸에 복사해 저장한다. 완료는 하지 않는다(T6 4.5.1절 #2).
  const copyPrevious = () => {
    setNotice(null);
    setMissing([]);
    remember(placeholders);
    void run(() => onUpdate(placeholders));
  };
  const copyable = fields.some((field) => placeholders[field] !== undefined);

  const toggleComplete = async () => {
    if (busy) return;
    setNotice(null);
    if (set.isCompleted) {
      setBusy(true);
      await run(onUncomplete);
      setBusy(false);
      return;
    }
    const draft = completionDraft(shownValues, placeholders, trackingType);
    if (draft.missing.length > 0) {
      setMissing(draft.missing);
      document.getElementById(`${inputIds}-${draft.missing[0]}`)?.focus();
      return;
    }
    setMissing([]);
    remember(draft.values);
    setBusy(true);
    await run(() => onComplete(draft.values));
    setBusy(false);
  };

  const retry = async () => {
    if (!failure || busy) return;
    setBusy(true);
    await run(failure.retry);
    setBusy(false);
  };

  const message = missing[0] ? MISSING_VALUE_MESSAGES[missing[0]] : notice;
  const describedBy = message ? messageId : undefined;

  return (
    <li
      data-set-id={set.id}
      aria-label={rowLabel}
      className={cn(
        'rounded-xl border-l-4 border-transparent px-1 py-1 motion-safe:transition-colors motion-safe:duration-150',
        set.isCompleted && 'border-set-done bg-set-done-soft',
      )}
    >
      <div className={gridClassName}>
        <ItemMenu
          label={rowLabel}
          trigger={<span className="text-base font-semibold tabular-nums">{number}</span>}
          // 버튼에 보이는 세트 번호가 이름 안에 한 단어로 들어가도록 띄어 쓴다
          triggerLabel={`${exerciseName} ${number} 세트 메뉴`}
          actions={[
            {
              label: rpeOpen ? WORKOUT_TEXTS.rpeClose : WORKOUT_TEXTS.rpeOpen,
              onSelect: () => setRpeOpen((open) => !open),
            },
            { label: '세트 삭제', destructive: true, onSelect: onRemove },
          ]}
        />
        {copyable ? (
          <button
            type="button"
            aria-label={`${rowLabel} ${previous.label}`}
            onClick={copyPrevious}
            className="touch-target truncate rounded-lg px-1 text-center text-sm text-muted-foreground tabular-nums transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {previous.text}
          </button>
        ) : (
          <span className="truncate text-center text-sm text-muted-foreground tabular-nums">
            <span aria-hidden="true">{previous.text}</span>
            <span className="sr-only">{previous.label}</span>
          </span>
        )}
        {fields.map((field) => (
          <SetValueInput
            key={field}
            id={`${inputIds}-${field}`}
            field={field}
            value={shown(field)}
            placeholder={placeholders[field]}
            label={`${rowLabel} ${FIELD_NAMES[field]}`}
            invalid={missing.includes(field)}
            describedBy={missing.includes(field) ? describedBy : undefined}
            onChange={(value) => change(field, value)}
          />
        ))}
        <button
          type="button"
          role="checkbox"
          aria-checked={set.isCompleted}
          aria-label={`${rowLabel} 완료`}
          aria-describedby={describedBy}
          disabled={busy}
          onClick={() => void toggleComplete()}
          className={cn(
            'flex size-12 items-center justify-center justify-self-center rounded-full border-2 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none motion-safe:transition-colors motion-safe:duration-150',
            set.isCompleted
              ? 'border-set-done bg-set-done text-success-foreground'
              : 'border-input bg-background text-transparent',
          )}
        >
          {/* 완료하면 아이콘이 0.75배에서 1배로 커진다. 움직임 줄이기에서는 전환 없이 바로 바뀐다 */}
          <CheckIcon
            aria-hidden="true"
            className={cn(
              'size-6 motion-safe:transition-transform motion-safe:duration-150',
              set.isCompleted ? 'scale-100' : 'scale-75',
            )}
            strokeWidth={3}
          />
        </button>
      </div>
      {rpeOpen ? (
        <div className="mt-1 flex items-center gap-2 px-1">
          <span aria-hidden="true" className="text-sm text-muted-foreground">
            RPE
          </span>
          <NumberStepper
            {...NUMBER_STEPPER_PRESETS.rpe}
            id={`${inputIds}-rpe`}
            label={`${rowLabel} RPE`}
            value={rpe}
            allowEmpty
            onChange={changeRpe}
            className="min-w-0 flex-1"
          />
        </div>
      ) : (
        rpe !== null && <p className="mt-1 px-1 text-sm text-muted-foreground">{formatRpe(rpe)}</p>
      )}
      {message && (
        <p
          id={messageId}
          role="alert"
          className="mt-1 flex items-center gap-1 px-1 text-sm text-destructive"
        >
          <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
          {message}
        </p>
      )}
      {failure && (
        <div role="alert" className="mt-1 flex items-center gap-2 px-1 text-sm text-destructive">
          <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            {failure.kind === 'quota' ? SAVE_FAILURE_MESSAGES.quota : WORKOUT_TEXTS.notSaved}
          </span>
          {failure.kind === 'quota' ? (
            <Button type="button" variant="outline" size="sm" onClick={onOpenSettings}>
              {OPEN_SETTINGS_LABEL}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void retry()}
            >
              {WORKOUT_TEXTS.retry}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

const FIELD_NAMES: Record<SetValueField, string> = {
  weight: '중량',
  reps: '횟수',
  durationSec: '시간',
};
