import { formatDurationInput, parseDurationInput } from './duration';
import { StepperField, type StepperCommonProps } from './StepperField';
import { spokenDuration } from './stepper';

export interface DurationInputProps extends StepperCommonProps {
  /** 초 */
  step?: number;
  /** 초 */
  min?: number;
  /** 초 */
  max?: number;
  snap?: boolean;
}

/**
 * 시간 입력 (IA 3.1.1절). 값은 초 정수, 표시는 `mm:ss`(60분 이상 `h:mm:ss`).
 * 용도별 설정은 `DURATION_PRESETS`를 펼쳐 쓴다.
 * 예: `<DurationInput {...DURATION_PRESETS.rest} label="휴식 시간" value={sec} onChange={setSec} />`
 */
export function DurationInput({
  step = 15,
  min = 0,
  max = 86400,
  snap = false,
  ...props
}: DurationInputProps) {
  return (
    <StepperField
      {...props}
      range={{ step, min, max, precision: 0, snap }}
      stepLabel={spokenDuration(step)}
      format={formatDurationInput}
      parse={parseDurationInput}
      valueText={spokenDuration}
      inputMode="numeric"
    />
  );
}
