import { MinusIcon, PlusIcon } from 'lucide-react';
import { useEffect, useEffectEvent, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { DURATION_PRESETS, NUMBER_STEPPER_PRESETS } from '@/ui/components/common';
import { formatDurationInput, parseDurationInput } from '@/ui/components/common/duration';
import {
  canStep,
  commitInput,
  parseDecimalInput,
  roundTo,
  spokenDuration,
  stepValue,
  withUnit,
  type StepperRange,
} from '@/ui/components/common/stepper';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import type { SetValueField } from './setValues';

interface FieldConfig {
  range: StepperRange;
  /** 입력 보조 바에 보이는 칸 이름 */
  name: string;
  /** 버튼 이름에 쓰는 한 번 증감량. 예: `2.5 kg` */
  stepLabel: string;
  format: (value: number | null) => string;
  parse: (text: string) => number | null;
  valueText: (value: number) => string;
  inputMode: 'decimal' | 'numeric';
}

const { weight, reps } = NUMBER_STEPPER_PRESETS;
const formatNumber = (precision: number) => (value: number | null) =>
  value === null ? '' : String(roundTo(value, precision));

/** 입력칸 설정 (T6 2.1절 표). 중량·횟수는 IA 3.1절 기본 설정, 시간은 3.1.1절 "세트 시간" */
const FIELD_CONFIGS: Record<SetValueField, FieldConfig> = {
  weight: {
    range: weight,
    name: '중량',
    stepLabel: withUnit(String(weight.step), weight.unit),
    format: formatNumber(weight.precision),
    parse: parseDecimalInput,
    valueText: (value) => withUnit(String(roundTo(value, weight.precision)), weight.unit),
    inputMode: 'decimal',
  },
  reps: {
    range: reps,
    name: '횟수',
    stepLabel: withUnit(String(reps.step), reps.unit),
    format: formatNumber(reps.precision),
    parse: parseDecimalInput,
    valueText: (value) => withUnit(String(value), reps.unit),
    inputMode: 'numeric',
  },
  durationSec: {
    range: DURATION_PRESETS.setDuration,
    name: '시간',
    stepLabel: spokenDuration(DURATION_PRESETS.setDuration.step),
    format: formatDurationInput,
    parse: parseDurationInput,
    valueText: spokenDuration,
    inputMode: 'numeric',
  },
};

/** 입력 보조 바 `다음`이 옮겨 갈 세트 입력칸 표시 */
const SET_INPUT_SELECTOR = '[data-set-input]';

export interface SetValueInputProps {
  id?: string;
  field: SetValueField;
  value: number | null;
  /** 이전 기록 값. 빈 칸일 때 회색으로 보인다 */
  placeholder?: number;
  /** 접근성 이름. 예: `벤치프레스 1세트 중량` */
  label: string;
  invalid?: boolean;
  /** 오류 문구 요소 id */
  describedBy?: string;
  onChange: (value: number | null) => void;
}

/**
 * 세트 행의 compact 입력칸 (T6 2.1절). 360px 폭에 맞추려 입력칸만 그리고,
 * 포커스가 가면 화면 아래 입력 보조 바에 `-`/`+`와 `다음`을 보여 준다.
 * `-`/`+`는 누르는 즉시, 직접 입력은 blur·Enter에서 `onChange`를 부른다(T6 2.2절).
 */
export function SetValueInput({
  id,
  field,
  value,
  placeholder,
  label,
  invalid = false,
  describedBy,
  onChange,
}: SetValueInputProps) {
  const config = FIELD_CONFIGS[field];
  const { range, format } = config;
  /** 편집 중인 문자열. null이면 value를 표시한다 */
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [input, setInput] = useState<HTMLInputElement | null>(null);

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const result = commitInput(config.parse(draft), range, true);
    if (result.kind === 'empty') {
      if (value !== null) onChange(null);
    } else if (result.kind === 'value' && result.value !== value) {
      onChange(result.value);
    }
    // 숫자가 아니면 이전 값으로 되돌린다.
  };

  // 포커스 중 앱이 백그라운드로 가면 입력 중인 값을 바로 저장한다(T6 4.3.4절).
  const onHidden = useEffectEvent(() => {
    if (document.visibilityState === 'hidden') commit();
  });
  useEffect(() => {
    if (!focused) return;
    const listener = () => onHidden();
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  }, [focused]);

  /** 입력 중인 값이 있으면 그 값에서 증감한다 */
  const step = (direction: 1 | -1) => {
    const typed = draft === null ? value : config.parse(draft);
    const current = typed !== null && Number.isFinite(typed) ? typed : value;
    if (!canStep(current, direction, range)) return;
    const next = stepValue(current, direction, range);
    if (draft !== null) setDraft(format(next));
    onChange(next);
  };

  const focusNext = () => {
    if (!input) return;
    const all = [...document.querySelectorAll<HTMLInputElement>(SET_INPUT_SELECTOR)];
    const next = all[all.indexOf(input) + 1];
    if (next) next.focus();
    else input.blur();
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

  return (
    <>
      <input
        ref={setInput}
        id={id}
        data-set-input
        type="text"
        role="spinbutton"
        inputMode={config.inputMode}
        autoComplete="off"
        aria-label={label}
        aria-valuenow={value ?? undefined}
        aria-valuemin={range.min}
        aria-valuemax={range.max}
        aria-valuetext={value === null ? undefined : config.valueText(value)}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        placeholder={placeholder === undefined ? undefined : format(placeholder)}
        value={draft ?? format(value)}
        onFocus={(event) => {
          setFocused(true);
          setDraft(format(value));
          event.currentTarget.select();
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={onKeyDown}
        className={cn(
          'h-11 min-h-11 w-full min-w-11 rounded-md border border-input bg-background px-1 text-center text-base tabular-nums shadow-xs outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        )}
      />
      {focused &&
        createPortal(
          <InputAccessoryBar
            label={label}
            name={config.name}
            stepLabel={config.stepLabel}
            canDecrease={canStep(value, -1, range)}
            canIncrease={canStep(value, 1, range)}
            onStep={step}
            onNext={focusNext}
          />,
          document.body,
        )}
    </>
  );
}

/** 버튼을 눌러도 입력칸 포커스(모바일 키보드)를 유지한다 */
const keepFocus = (event: PointerEvent<HTMLButtonElement>) => event.preventDefault();

/** 키보드 바로 위 입력 보조 바 (T6 4.3.1절): `[ -2.5 ]  중량  [ +2.5 ]  [ 다음 ]` */
function InputAccessoryBar({
  label,
  name,
  stepLabel,
  canDecrease,
  canIncrease,
  onStep,
  onNext,
}: {
  label: string;
  name: string;
  stepLabel: string;
  canDecrease: boolean;
  canIncrease: boolean;
  onStep: (direction: 1 | -1) => void;
  onNext: () => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="입력 보조"
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background pb-(--fp-safe-bottom)"
    >
      <div className="mx-auto flex w-full items-center gap-2 px-4 py-2 md:max-w-[640px] lg:max-w-[720px]">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label={`${label} ${stepLabel} 줄이기`}
          disabled={!canDecrease}
          onPointerDown={keepFocus}
          onClick={() => onStep(-1)}
        >
          <MinusIcon className="size-6" strokeWidth={2.5} />
        </Button>
        <span className="min-w-0 flex-1 truncate text-center text-sm font-medium">{name}</span>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label={`${label} ${stepLabel} 늘리기`}
          disabled={!canIncrease}
          onPointerDown={keepFocus}
          onClick={() => onStep(1)}
        >
          <PlusIcon className="size-6" strokeWidth={2.5} />
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="touch-target-lg"
          onPointerDown={keepFocus}
          onClick={onNext}
        >
          다음
        </Button>
      </div>
    </div>
  );
}
