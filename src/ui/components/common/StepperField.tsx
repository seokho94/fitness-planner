import { CircleAlertIcon, MinusIcon, PlusIcon } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { canStep, commitInput, stepValue, type StepperRange } from './stepper';

/** 버튼을 이 시간 이상 누르고 있으면 반복 증감 (IA 3.1절) */
const HOLD_DELAY_MS = 500;
const HOLD_INTERVAL_MS = 100;

interface HoldTimers {
  delay: ReturnType<typeof setTimeout> | null;
  repeat: ReturnType<typeof setInterval> | null;
  /** 반복 증감이 한 번이라도 일어났는지 */
  repeated: boolean;
}

function clearHoldTimers(timers: HoldTimers) {
  if (timers.delay) clearTimeout(timers.delay);
  if (timers.repeat) clearInterval(timers.repeat);
  timers.delay = null;
  timers.repeat = null;
}

export interface StepperCommonProps {
  value: number | null;
  onChange: (value: number | null) => void;
  /** 접근성 이름. 화면에 라벨이 없어도 필수 */
  label: string;
  placeholder?: string;
  disabled?: boolean;
  /** 오류 문구. 있으면 오류 상태 */
  error?: string;
  /** 빈 칸(null) 허용 */
  allowEmpty?: boolean;
  /** 직접 입력 값을 min~max로 자른다. false면 자르지 않고 오류 상태로 둔다 */
  clamp?: boolean;
  /** 빈 칸에서 `-`/`+`를 누를 때 시작할 값. 없으면 min (T8 2.1절: 최근 기록 값) */
  emptyStart?: number;
  /** 세션 화면(S-08)은 48px 버튼 */
  size?: 'default' | 'lg';
  id?: string;
  className?: string;
}

interface StepperFieldProps extends StepperCommonProps {
  range: StepperRange;
  /** 입력칸 안 오른쪽에 붙여 표시하는 단위 */
  unit?: string;
  /** 버튼 이름에 쓰는 한 번 증감량. 예: `2.5 kg`, `15초` */
  stepLabel: string;
  format: (value: number | null) => string;
  parse: (text: string) => number | null;
  /** 스크린리더가 읽는 현재 값 */
  valueText: (value: number) => string;
  inputMode: HTMLAttributes<HTMLInputElement>['inputMode'];
}

/** NumberStepper·DurationInput 공통 본체: `[-| 값 |+]` */
export function StepperField({
  value,
  onChange,
  label,
  placeholder,
  disabled = false,
  error,
  allowEmpty = false,
  clamp = true,
  emptyStart,
  size = 'default',
  id,
  className,
  range,
  unit,
  stepLabel,
  format,
  parse,
  valueText,
  inputMode,
}: StepperFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  /** 편집 중인 문자열. null이면 value를 표시한다 */
  const [draft, setDraft] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  // 길게 누르기 반복 중에도 최신 값에서 계산하도록 ref로 들고 있는다.
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const hold = useRef<HoldTimers>({ delay: null, repeat: null, repeated: false });
  const stopHold = () => clearHoldTimers(hold.current);
  useEffect(() => {
    const timers = hold.current;
    return () => clearHoldTimers(timers);
  }, []);

  const emit = (next: number | null) => {
    valueRef.current = next;
    setInputError(null);
    onChange(next);
  };

  const step = (direction: 1 | -1) => {
    const current = valueRef.current;
    if (disabled || !canStep(current, direction, range)) {
      stopHold();
      return;
    }
    setDraft(null);
    emit(stepValue(current ?? emptyStart ?? null, direction, range));
  };

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const result = commitInput(parse(draft), range, clamp);
    switch (result.kind) {
      case 'empty':
        if (allowEmpty) {
          if (value !== null) emit(null);
        } else {
          // 빈 칸 그대로 두고 오류를 보인다. 값을 고치면 해제된다.
          setDraft('');
          setInputError('값을 입력해 주세요');
        }
        return;
      case 'invalid':
        // 숫자가 아니면 이전 값으로 되돌린다.
        return;
      case 'value':
        if (result.value !== value) emit(result.value);
        setInputError(
          result.outOfRange
            ? `${format(range.min)}~${format(range.max)} 사이로 입력해 주세요`
            : null,
        );
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      step(event.key === 'ArrowUp' ? 1 : -1);
    }
  };

  // 핸들러를 만드는 함수를 렌더 중에 부르면 react-hooks/refs가 ref 읽기로 본다. JSX에서 직접 연결한다.
  const startHold = (direction: 1 | -1, event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const timers = hold.current;
    clearHoldTimers(timers);
    timers.repeated = false;
    timers.delay = setTimeout(() => {
      timers.repeated = true;
      step(direction);
      timers.repeat = setInterval(() => step(direction), HOLD_INTERVAL_MS);
    }, HOLD_DELAY_MS);
  };

  const clickStep = (direction: 1 | -1) => {
    // 길게 눌러 반복한 뒤 손을 뗄 때 생기는 click은 한 번 더 세지 않는다.
    if (hold.current.repeated) {
      hold.current.repeated = false;
      return;
    }
    step(direction);
  };

  const shownError = error ?? inputError ?? undefined;
  const buttonSize = size === 'lg' ? 'icon-lg' : 'icon';
  const iconClass = size === 'lg' ? 'size-6' : 'size-5';

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-stretch gap-2">
        <Button
          type="button"
          variant="outline"
          size={buttonSize}
          aria-label={`${label} ${stepLabel} 줄이기`}
          disabled={disabled || !canStep(value, -1, range)}
          onPointerDown={(event) => startHold(-1, event)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onClick={() => clickStep(-1)}
        >
          <MinusIcon className={iconClass} strokeWidth={2.5} />
        </Button>
        <div className="relative min-w-0 flex-1">
          <input
            id={inputId}
            type="text"
            role="spinbutton"
            inputMode={inputMode}
            autoComplete="off"
            aria-label={label}
            aria-valuenow={value ?? undefined}
            aria-valuemin={range.min}
            aria-valuemax={range.max}
            aria-valuetext={value === null ? undefined : valueText(value)}
            aria-invalid={shownError ? true : undefined}
            aria-describedby={shownError ? errorId : undefined}
            disabled={disabled}
            placeholder={placeholder}
            value={draft ?? format(value)}
            onFocus={(event) => {
              setDraft(format(value));
              event.currentTarget.select();
            }}
            onChange={(event) => {
              setDraft(event.target.value);
              setInputError(null);
            }}
            onBlur={commit}
            onKeyDown={onKeyDown}
            className={cn(
              'h-full w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-center text-base tabular-nums shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20',
              size === 'lg' ? 'min-h-12 text-num-lg' : 'min-h-11',
              unit && 'pr-10',
            )}
          />
          {unit && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
            >
              {unit}
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size={buttonSize}
          aria-label={`${label} ${stepLabel} 늘리기`}
          disabled={disabled || !canStep(value, 1, range)}
          onPointerDown={(event) => startHold(1, event)}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onClick={() => clickStep(1)}
        >
          <PlusIcon className={iconClass} strokeWidth={2.5} />
        </Button>
      </div>
      {shownError && (
        <p id={errorId} role="alert" className="flex items-center gap-1 text-sm text-destructive">
          <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
          {shownError}
        </p>
      )}
    </div>
  );
}
