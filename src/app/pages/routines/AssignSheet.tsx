import { ChevronRightIcon } from 'lucide-react';
import { useId } from 'react';
import type { DayOfWeek, UUID } from '@/domain/types';
import type { RoutineOption } from '@/state/useWeeklyPlan';
import { BottomSheet } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/ui/components/ui/radio-group';
import { WEEKLY_PLAN_TEXTS as T } from './weeklyPlanTexts';

/** 휴식 항목의 radio 값. 루틴 id(UUID)와 겹치지 않는다 */
export const REST_VALUE = 'rest';

export interface AssignSheetProps {
  /** 연 요일. `null`이면 닫혀 있다 */
  dayOfWeek: DayOfWeek | null;
  routines: RoutineOption[];
  /** 그 요일에 배정된 루틴. 휴식일이면 `null` */
  currentRoutineId: UUID | null;
  busy: boolean;
  error?: string;
  onClose: () => void;
  /** 루틴 id 또는 휴식이면 `null` */
  onChoose: (routineId: UUID | null) => void;
  onEditRoutine: (routineId: UUID) => void;
}

/**
 * 배정 시트 (T5 5.4절). 항목을 누르면 바로 저장하므로 radio 값은 바깥에서만 바꾼다.
 * 방향키로 포커스만 옮겨도 Radix가 값을 바꾸려 하므로 `onValueChange` 대신 누름(click)으로 고른다.
 */
export function AssignSheet({
  dayOfWeek,
  routines,
  currentRoutineId,
  busy,
  error,
  onClose,
  onChoose,
  onEditRoutine,
}: AssignSheetProps) {
  const baseId = useId();
  const day = dayOfWeek ?? 1;
  const value = currentRoutineId ?? REST_VALUE;
  const items = [
    ...routines.map(({ routine, exerciseCount }) => ({
      value: routine.id,
      label: routine.name,
      detail: `(${T.exerciseCount(exerciseCount)})`,
    })),
    { value: REST_VALUE, label: T.restOption, detail: '' },
  ];

  return (
    <BottomSheet
      open={dayOfWeek !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={T.sheetTitle(day)}
      description={T.sheetDescription(day)}
      busy={busy}
      error={error}
      footer={
        <Button
          type="button"
          variant="outline"
          disabled={currentRoutineId === null}
          onClick={() => {
            if (currentRoutineId) onEditRoutine(currentRoutineId);
          }}
        >
          {T.editRoutine}
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      }
    >
      <RadioGroup
        value={value}
        disabled={busy}
        aria-label={T.sheetTitle(day)}
        className="gap-0 divide-y"
      >
        {items.map((item) => {
          const id = `${baseId}-${item.value}`;
          return (
            <label
              key={item.value}
              htmlFor={id}
              className="flex min-h-14 cursor-pointer items-center gap-3 py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="font-medium break-words">{item.label}</span>
                {item.detail && (
                  <span className="ml-2 text-sm text-muted-foreground">{item.detail}</span>
                )}
              </span>
              <RadioGroupItem
                id={id}
                value={item.value}
                onClick={() => onChoose(item.value === REST_VALUE ? null : item.value)}
              />
            </label>
          );
        })}
      </RadioGroup>
    </BottomSheet>
  );
}
