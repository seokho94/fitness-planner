import { CircleAlertIcon, PlusIcon, XIcon } from 'lucide-react';
import { Button } from '@/ui/components/ui/button';
import { Input } from '@/ui/components/ui/input';
import { setFieldsOf, type SetValueField } from '../workout/setValues';
import { SetValueInput } from '../workout/SetValueInput';
import { WORKOUT_TEXTS } from '../workout/workoutTexts';
import { HISTORY_TEXTS, SESSION_EDIT_TEXTS as T } from './historyTexts';
import {
  canAddSet,
  editInputId,
  type DraftBlock,
  type DraftErrors,
  type SessionDraft,
  type TimeField,
} from './sessionDraft';

/** 세트 표 열: 세트 번호, 입력칸(1~2개), 삭제 */
const GRID_CLASS = {
  1: 'grid grid-cols-[2.75rem_minmax(2.75rem,1fr)_2.75rem] items-center gap-2',
  2: 'grid grid-cols-[2.75rem_minmax(2.75rem,1fr)_minmax(2.75rem,1fr)_2.75rem] items-center gap-2',
} as const;

const COLUMN_TITLES: Record<SetValueField, string> = {
  weight: 'kg',
  reps: '회',
  durationSec: '분:초',
};

const FIELD_NAMES: Record<SetValueField, string> = {
  weight: '중량',
  reps: '횟수',
  durationSec: '시간',
};

export type DraftTimeInput = 'startDate' | 'startTime' | 'endDate' | 'endTime';

export interface SessionEditorProps {
  draft: SessionDraft;
  /** 보여 줄 오류(blur했거나 저장을 누른 칸만) */
  errors: DraftErrors;
  onTimeChange: (input: DraftTimeInput, value: string) => void;
  onTimeBlur: (which: TimeField) => void;
  onSetChange: (
    exerciseId: string,
    key: string,
    field: SetValueField,
    value: number | null,
  ) => void;
  onRemoveSet: (exerciseId: string, key: string) => void;
  onAddSet: (exerciseId: string) => void;
}

/** S-12 수정 모드 본문 (T6 3.4절 수정 모드 #2~#5). 요약 지표와 운동별 끝 줄은 그리지 않는다 */
export function SessionEditor({
  draft,
  errors,
  onTimeChange,
  onTimeBlur,
  onSetChange,
  onRemoveSet,
  onAddSet,
}: SessionEditorProps) {
  const visible = draft.blocks.filter((block) => block.sets.length > 0);
  return (
    <>
      <fieldset className="flex flex-col gap-3 rounded-lg border p-4">
        <legend className="sr-only">{T.title}</legend>
        <TimeRow
          which="start"
          label={T.start}
          draft={draft}
          error={errors.start}
          {...{ onTimeChange, onTimeBlur }}
        />
        <TimeRow
          which="end"
          label={T.end}
          draft={draft}
          error={errors.end}
          {...{ onTimeChange, onTimeBlur }}
        />
      </fieldset>
      {visible.map((block, index) => (
        <EditBlock
          key={block.exerciseId}
          number={index + 1}
          block={block}
          errors={errors}
          onSetChange={onSetChange}
          onRemoveSet={onRemoveSet}
          onAddSet={onAddSet}
        />
      ))}
    </>
  );
}

function TimeRow({
  which,
  label,
  draft,
  error,
  onTimeChange,
  onTimeBlur,
}: {
  which: TimeField;
  label: string;
  draft: SessionDraft;
  error: string | undefined;
} & Pick<SessionEditorProps, 'onTimeChange' | 'onTimeBlur'>) {
  const dateKey = which === 'start' ? 'startDate' : 'endDate';
  const timeKey = which === 'start' ? 'startTime' : 'endTime';
  const errorId = `session-edit-${which}-error`;
  const common = {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    onBlur: () => onTimeBlur(which),
  } as const;
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-[2.5rem_1fr_7rem] items-center gap-2">
        <span aria-hidden="true" className="text-sm font-medium">
          {label}
        </span>
        <Input
          id={editInputId.time(which)}
          type="date"
          aria-label={T.dateLabel(label)}
          value={draft[dateKey]}
          onChange={(event) => onTimeChange(dateKey, event.target.value)}
          {...common}
        />
        <Input
          type="time"
          aria-label={T.timeLabel(label)}
          value={draft[timeKey]}
          onChange={(event) => onTimeChange(timeKey, event.target.value)}
          {...common}
        />
      </div>
      {error && <ErrorText id={errorId} message={error} />}
    </div>
  );
}

function EditBlock({
  number,
  block,
  errors,
  onSetChange,
  onRemoveSet,
  onAddSet,
}: {
  number: number;
  block: DraftBlock;
  errors: DraftErrors;
} & Pick<SessionEditorProps, 'onSetChange' | 'onRemoveSet' | 'onAddSet'>) {
  const { exercise, exerciseId } = block;
  const name = exercise?.name ?? HISTORY_TEXTS.unknownExercise;
  const fields = exercise ? setFieldsOf(exercise.trackingType) : [];
  const gridClassName = GRID_CLASS[fields.length === 2 ? 2 : 1];
  const full = !canAddSet(block);
  const limitId = `session-edit-${exerciseId}-limit`;
  let normalIndex = 0;

  return (
    <section aria-label={name} className="flex flex-col gap-2 rounded-lg border p-4">
      <h3 className="flex flex-wrap items-center gap-x-2 font-semibold break-words">
        {number}. {name}
        {exercise?.deletedAt && (
          <span className="rounded-sm border px-1.5 text-xs font-normal text-muted-foreground">
            {HISTORY_TEXTS.deletedExercise}
          </span>
        )}
      </h3>
      {!exercise && <p className="text-sm text-muted-foreground">{T.readOnlyBlock}</p>}
      {exercise && (
        <div
          aria-hidden="true"
          className={`${gridClassName} px-1 text-center text-xs font-medium text-muted-foreground`}
        >
          <span>{T.setHeader}</span>
          {fields.map((field) => (
            <span key={field}>{COLUMN_TITLES[field]}</span>
          ))}
          <span>{T.deleteHeader}</span>
        </div>
      )}
      <ol aria-label={`${name} 세트`} className="flex flex-col gap-1">
        {block.sets.map((set) => {
          const mark = set.setType === 'NORMAL' ? String(++normalIndex) : HISTORY_TEXTS.warmupMark;
          const rowLabel = `${name} ${mark}세트`;
          const setErrors = errors.sets[set.key] ?? {};
          const firstError = fields.map((field) => setErrors[field]).find(Boolean);
          const errorId = `session-edit-${set.key}-error`;
          if (!exercise) {
            return (
              <li key={set.key} className="flex gap-3 px-1 tabular-nums">
                <span className="w-6 text-sm text-muted-foreground">{mark}</span>
                <span>–</span>
              </li>
            );
          }
          return (
            <li key={set.key} aria-label={rowLabel} className="px-1 py-1">
              <div className={gridClassName}>
                <span className="text-center text-base font-semibold tabular-nums">{mark}</span>
                {fields.map((field) => (
                  <SetValueInput
                    key={field}
                    id={editInputId.set(set.key, field)}
                    field={field}
                    value={set[field]}
                    label={`${rowLabel} ${FIELD_NAMES[field]}`}
                    invalid={setErrors[field] !== undefined}
                    describedBy={setErrors[field] ? errorId : undefined}
                    onChange={(value) => onSetChange(exerciseId, set.key, field, value)}
                  />
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label={T.removeSet(mark)}
                  onClick={() => onRemoveSet(exerciseId, set.key)}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </div>
              {firstError && <ErrorText id={errorId} message={firstError} />}
            </li>
          );
        })}
      </ol>
      {exercise && (
        <div className="flex flex-col items-start gap-1">
          <Button
            type="button"
            variant="outline"
            disabled={full}
            aria-label={`${name} ${T.addSet}`}
            aria-describedby={full ? limitId : undefined}
            onClick={() => onAddSet(exerciseId)}
          >
            <PlusIcon aria-hidden="true" />
            {T.addSet}
          </Button>
          {full && (
            <p id={limitId} className="text-sm text-muted-foreground">
              {WORKOUT_TEXTS.setLimit}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function ErrorText({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="mt-1 flex items-center gap-1 text-sm text-destructive">
      <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
      {message}
    </p>
  );
}
