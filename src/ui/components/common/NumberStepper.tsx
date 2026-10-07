import { StepperField, type StepperCommonProps } from './StepperField';
import { parseDecimalInput, roundTo, withUnit } from './stepper';

export interface NumberStepperProps extends StepperCommonProps {
  step?: number;
  min?: number;
  max?: number;
  /** 소수 자리 수. 직접 입력 값은 이 자리에서 반올림 */
  precision?: number;
  /** 표시 단위(`kg`, `회`, `%`) */
  unit?: string;
  /** `-`/`+` 결과를 step 배수로 맞춘다 */
  snap?: boolean;
}

/**
 * 숫자 스테퍼 (IA 3.1절). 항목별 설정은 `NUMBER_STEPPER_PRESETS`를 펼쳐 쓴다.
 * 예: `<NumberStepper {...NUMBER_STEPPER_PRESETS.weight} label="중량" value={w} onChange={setW} />`
 */
export function NumberStepper({
  step = 1,
  min = 0,
  max = 9999,
  precision = 0,
  unit = '',
  snap = false,
  ...props
}: NumberStepperProps) {
  const format = (value: number | null) =>
    value === null ? '' : String(roundTo(value, precision));
  return (
    <StepperField
      {...props}
      range={{ step, min, max, precision, snap }}
      unit={unit}
      stepLabel={withUnit(String(step), unit)}
      format={format}
      parse={parseDecimalInput}
      valueText={(value) => withUnit(format(value), unit)}
      inputMode={precision > 0 ? 'decimal' : 'numeric'}
    />
  );
}
