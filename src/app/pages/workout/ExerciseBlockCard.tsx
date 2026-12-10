import { PlusIcon } from 'lucide-react';
import { formatDate } from '@/domain/format';
import type { WorkoutSet } from '@/domain/types';
import type { ExerciseBlock, PreviousRecordResult } from '@/state/useWorkoutSession';
import { usePreviousRecord } from '@/state/useWorkoutSession';
import { Button } from '@/ui/components/ui/button';
import { ItemMenu } from '../routines/ItemMenu';
import { previousCell } from './previousFormat';
import { SetRow, type SetRowProps } from './SetRow';
import { placeholderValues, setFieldsOf, type SetValueField } from './setValues';
import { MAX_SETS_PER_BLOCK, WORKOUT_TEXTS } from './workoutTexts';

/** 세트 표 열: 세트 번호, 지난, 입력칸(1~2개), 완료. 입력칸은 360px 폭에서도 44px 이상이다 */
const GRID_CLASS = {
  1: 'grid grid-cols-[2.75rem_minmax(4.5rem,1fr)_minmax(2.75rem,1fr)_2.75rem] items-center gap-2',
  2: 'grid grid-cols-[2.75rem_minmax(4.5rem,1fr)_minmax(2.75rem,1fr)_minmax(2.75rem,1fr)_2.75rem] items-center gap-2',
} as const;

const COLUMN_TITLES: Record<SetValueField, string> = {
  weight: 'kg',
  reps: '회',
  durationSec: '분:초',
};

type RowHandlers = Pick<
  SetRowProps,
  'onUpdate' | 'onComplete' | 'onUncomplete' | 'onRemove' | 'onFailureChange'
>;

export interface ExerciseBlockCardProps {
  block: ExerciseBlock;
  sessionId: string;
  onAddSet: () => void;
  onRemoveExercise: () => void;
  /** 세트마다 저장·삭제 동작 */
  rowHandlers: (set: WorkoutSet) => RowHandlers;
  onOpenSettings: () => void;
}

/** 운동 블록 (T6 3.1절 #3, #5~#8, #10): 머리줄, 세트 표, `+ 세트 추가` */
export function ExerciseBlockCard({
  block,
  sessionId,
  onAddSet,
  onRemoveExercise,
  rowHandlers,
  onOpenSettings,
}: ExerciseBlockCardProps) {
  const { exercise, exerciseOrder, sets } = block;
  const fields = setFieldsOf(exercise.trackingType);
  const gridClassName = GRID_CLASS[fields.length === 2 ? 2 : 1];
  const previous = usePreviousRecord(exercise.id, sessionId);
  const previousSets = previous.status === 'ready' ? (previous.record?.sets ?? []) : [];
  const full = sets.length >= MAX_SETS_PER_BLOCK;
  const title = `${exerciseOrder + 1}. ${exercise.name}`;

  return (
    <section
      data-exercise-id={exercise.id}
      aria-label={exercise.name}
      className="flex flex-col gap-2 border-b px-4 py-4"
    >
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h2>
        <ItemMenu
          label={exercise.name}
          actions={[{ label: '운동 삭제', destructive: true, onSelect: onRemoveExercise }]}
        />
      </div>

      <PreviousHeading previous={previous} />

      <div
        aria-hidden="true"
        className={`${gridClassName} px-1 text-center text-xs font-medium text-muted-foreground`}
      >
        <span>세트</span>
        <span>{WORKOUT_TEXTS.previousColumn}</span>
        {fields.map((field) => (
          <span key={field}>{COLUMN_TITLES[field]}</span>
        ))}
        <span>완료</span>
      </div>

      <ol aria-label={`${exercise.name} 세트`} className="flex flex-col gap-1">
        {sets.map((set, index) => (
          <SetRow
            key={set.id}
            set={set}
            exerciseName={exercise.name}
            trackingType={exercise.trackingType}
            previous={previousCell(previousSets[index], exercise.trackingType)}
            placeholders={placeholderValues(previousSets[index], exercise.trackingType)}
            gridClassName={gridClassName}
            onOpenSettings={onOpenSettings}
            {...rowHandlers(set)}
          />
        ))}
      </ol>

      <div className="flex flex-col items-start gap-1">
        <Button
          type="button"
          variant="outline"
          disabled={full}
          aria-label={`${exercise.name} ${WORKOUT_TEXTS.addSet}`}
          aria-describedby={full ? `${exercise.id}-set-limit` : undefined}
          onClick={onAddSet}
        >
          <PlusIcon aria-hidden="true" />
          {WORKOUT_TEXTS.addSet}
        </Button>
        {full && (
          <p id={`${exercise.id}-set-limit`} className="text-sm text-muted-foreground">
            {WORKOUT_TEXTS.setLimit}
          </p>
        )}
      </div>
    </section>
  );
}

/** 이전 기록 머리줄 (T6 3.1절 #4, 4.5.1절 #1, 4.5.5절). 조회 중에는 자리만 둔다 */
function PreviousHeading({ previous }: { previous: PreviousRecordResult }) {
  let text = '';
  if (previous.status === 'error') text = WORKOUT_TEXTS.previousFailed;
  else if (previous.status === 'ready') {
    text = previous.record
      ? `${WORKOUT_TEXTS.previousHeading} ${formatDate(previous.record.session.startedAt)}`
      : WORKOUT_TEXTS.firstRecord;
  }
  return <p className="min-h-5 text-sm text-muted-foreground">{text}</p>;
}
