import { CheckIcon, CircleAlertIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/ui/components/ui/toggle-group';
import { cn } from '@/ui/lib/utils';

export interface FilterChipOption {
  /** 코드값(`CHEST` 등) */
  value: string;
  label: string;
  disabled?: boolean;
}

interface FilterChipGroupBaseProps {
  options: readonly FilterChipOption[];
  /** 그룹 접근성 이름. 예: "부위 필터" */
  label: string;
  disabled?: boolean;
  /** 오류 문구(입력 폼에서 필수 선택일 때) */
  error?: string;
  /** 그룹 아래 도움말. 그룹의 aria-describedby로 연결한다 */
  description?: string;
  className?: string;
}

export interface FilterChipGroupMultipleProps extends FilterChipGroupBaseProps {
  type?: 'multiple';
  /** 빈 배열 = 전체 */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** 있으면 맨 앞에 "전체" 칩을 둔다 */
  allLabel?: string;
}

export interface FilterChipGroupSingleProps extends FilterChipGroupBaseProps {
  type: 'single';
  value: string;
  onChange: (value: string) => void;
  allLabel?: never;
}

export type FilterChipGroupProps = FilterChipGroupMultipleProps | FilterChipGroupSingleProps;

/** "전체" 칩의 내부 값. 코드값과 겹치지 않게 한다 */
const ALL_VALUE = '__all__';

const chipClass =
  'hit-area h-9 shrink-0 rounded-full border border-input bg-background px-3.5 text-foreground hover:bg-accent data-[state=on]:border-transparent data-[state=on]:bg-accent data-[state=on]:text-accent-foreground';

function ChipContent({ label }: { label: string }) {
  return (
    <>
      {/* 선택 상태를 색만으로 구분하지 않도록 체크 아이콘을 함께 보인다(IA 5.6절). */}
      <CheckIcon
        aria-hidden="true"
        className="hidden size-4 group-data-[state=on]/chip:inline-block"
      />
      {label}
    </>
  );
}

/**
 * 필터 칩 (IA 3.6절). ToggleGroup을 둥근 칩으로 꾸미고, 넘치면 가로 스크롤한다.
 * multiple은 모두 해제하거나 "전체"를 누르면 빈 배열(= 전체)을 보낸다.
 */
export function FilterChipGroup(props: FilterChipGroupProps) {
  const { options, label, disabled = false, error, description, className } = props;
  const errorId = useId();
  const descriptionId = useId();
  const describedBy = [description && descriptionId, error && errorId].filter(Boolean).join(' ');
  const a11y = {
    'aria-label': label,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
  };
  const groupClass = cn('flex gap-2 overflow-x-auto py-1', className);

  const chips = options.map((option) => (
    <ToggleGroupItem
      key={option.value}
      value={option.value}
      disabled={option.disabled}
      className={cn('group/chip', chipClass)}
    >
      <ChipContent label={option.label} />
    </ToggleGroupItem>
  ));

  let group: ReactNode;
  if (props.type === 'single') {
    const { value, onChange } = props;
    group = (
      <ToggleGroup
        type="single"
        {...a11y}
        value={value}
        disabled={disabled}
        // 단일 선택은 선택을 비울 수 없다. 이미 선택된 칩을 다시 누르면 무시한다.
        onValueChange={(next) => {
          if (next) onChange(next);
        }}
        className={groupClass}
      >
        {chips}
      </ToggleGroup>
    );
  } else {
    const { value, onChange, allLabel } = props;
    const allSelected = value.length === 0;
    group = (
      <ToggleGroup
        type="multiple"
        {...a11y}
        value={allLabel && allSelected ? [ALL_VALUE] : [...value]}
        disabled={disabled}
        onValueChange={(next) => {
          if (allLabel && next.includes(ALL_VALUE) && !allSelected) {
            onChange([]);
            return;
          }
          onChange(next.filter((v) => v !== ALL_VALUE));
        }}
        className={groupClass}
      >
        {allLabel && (
          <ToggleGroupItem value={ALL_VALUE} className={cn('group/chip', chipClass)}>
            <ChipContent label={allLabel} />
          </ToggleGroupItem>
        )}
        {chips}
      </ToggleGroup>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      {group}
      {description && (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1 text-sm text-destructive">
          <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
