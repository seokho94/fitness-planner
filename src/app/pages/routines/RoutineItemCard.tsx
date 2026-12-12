import { CircleAlertIcon } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { Controller, type Control } from 'react-hook-form';
import { EQUIPMENT_LABELS, TRACKING_TYPE_LABELS } from '@/domain/labels';
import {
  ROUTINE_TARGET_LIMITS as LIMITS,
  type RoutineFormItem,
  type RoutineFormValues,
} from '@/domain/schemas/routineForm';
import { DURATION_PRESETS, DurationInput, NumberStepper } from '@/ui/components/common';
import { cn } from '@/ui/lib/utils';
import { ItemMenu } from './ItemMenu';
import { ReorderHandle } from './ReorderHandle';

export interface RoutineItemCardProps {
  control: Control<RoutineFormValues>;
  index: number;
  count: number;
  item: Pick<RoutineFormItem, 'name' | 'equipment' | 'trackingType'>;
  /** 편집 중 다른 곳에서 운동이 삭제됨 (T5 4.7절) */
  unavailable: boolean;
  lifted: boolean;
  onLiftChange: (lifted: boolean) => void;
  onMove: (from: number, to: number) => void;
  onDrop: (index: number) => void;
  onRemove: () => void;
  listRef: RefObject<HTMLElement | null>;
}

/** S-06 운동 항목 한 개: 핸들·이름·메뉴, `장비, 기록 유형`, 기록 유형별 목표값 칸 (T5 4.1·4.2절) */
export function RoutineItemCard({
  control,
  index,
  count,
  item,
  unavailable,
  lifted,
  onLiftChange,
  onMove,
  onDrop,
  onRemove,
  listRef,
}: RoutineItemCardProps) {
  const { name, equipment, trackingType } = item;
  const path = `items.${index}` as const;

  return (
    <li
      data-routine-item
      data-item-index={index}
      aria-label={name}
      className={cn(
        'rounded-lg border bg-background py-2 pr-1 pl-1',
        lifted && 'relative z-10 shadow-lg ring-2 ring-primary',
      )}
    >
      <div className="flex min-w-0 items-center gap-1">
        <ReorderHandle
          name={name}
          index={index}
          count={count}
          lifted={lifted}
          onLiftChange={onLiftChange}
          onMove={onMove}
          onDrop={onDrop}
          listRef={listRef}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{name}</p>
          <p className="truncate text-sm text-muted-foreground">
            {EQUIPMENT_LABELS[equipment]}, {TRACKING_TYPE_LABELS[trackingType]}
            {unavailable && (
              <span className="ml-2 inline-flex items-center gap-0.5 text-destructive">
                <CircleAlertIcon aria-hidden="true" className="size-3.5" />
                삭제된 운동
              </span>
            )}
          </p>
        </div>
        <ItemMenu
          label={name}
          actions={[
            { label: '위로 이동', disabled: index === 0, onSelect: () => onMove(index, index - 1) },
            {
              label: '아래로 이동',
              disabled: index === count - 1,
              onSelect: () => onMove(index, index + 1),
            },
            { label: '삭제', destructive: true, onSelect: onRemove },
          ]}
        />
      </div>

      <div className="mt-2 flex flex-col gap-2 pr-3 pl-12">
        <TargetRow label="세트">
          <Controller
            control={control}
            name={`${path}.targetSets`}
            render={({ field, fieldState }) => (
              <NumberStepper
                step={1}
                min={LIMITS.targetSets.min}
                max={LIMITS.targetSets.max}
                unit="세트"
                label={`${name} 세트`}
                value={field.value}
                onChange={(value) => field.onChange(value ?? LIMITS.targetSets.min)}
                error={fieldState.error?.message}
              />
            )}
          />
        </TargetRow>
        {trackingType !== 'DURATION' && (
          <TargetRow label="횟수">
            <Controller
              control={control}
              name={`${path}.targetReps`}
              render={({ field, fieldState }) => (
                <NumberStepper
                  step={1}
                  min={LIMITS.targetReps.min}
                  max={LIMITS.targetReps.max}
                  unit="회"
                  label={`${name} 횟수`}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                />
              )}
            />
          </TargetRow>
        )}
        {trackingType === 'WEIGHT_REPS' && (
          <TargetRow label="중량" hint="(선택)">
            <Controller
              control={control}
              name={`${path}.targetWeight`}
              render={({ field, fieldState }) => (
                <NumberStepper
                  step={2.5}
                  min={LIMITS.targetWeight.min}
                  max={LIMITS.targetWeight.max}
                  precision={2}
                  unit="kg"
                  allowEmpty
                  placeholder="비우면 세션에서 입력"
                  label={`${name} 중량`}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                />
              )}
            />
          </TargetRow>
        )}
        {trackingType === 'DURATION' && (
          <TargetRow label="시간">
            <Controller
              control={control}
              name={`${path}.targetDurationSec`}
              render={({ field, fieldState }) => (
                <DurationInput
                  {...DURATION_PRESETS.targetDuration}
                  label={`${name} 시간`}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                />
              )}
            />
          </TargetRow>
        )}
      </div>
    </li>
  );
}

function TargetRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-2">
      <span aria-hidden="true" className="pt-3 text-sm">
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      {children}
    </div>
  );
}
