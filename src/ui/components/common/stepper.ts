// NumberStepper·DurationInput의 값 계산 (IA 3.1절, 3.1.1절). 화면 없이 테스트한다.
import { RANGES } from '@/domain/constants';

export interface StepperRange {
  step: number;
  min: number;
  max: number;
  /** 소수 자리 수 */
  precision: number;
  /** `-`/`+` 결과를 step 배수로 맞춘다 */
  snap: boolean;
}

/** 나눗셈 오차(0.1 + 0.2 등)로 배수 판정이 어긋나지 않게 자르는 자릿수 */
const RATIO_DIGITS = 9;

export function roundTo(value: number, precision: number): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * `-`/`+` 한 번의 결과.
 * - snap=false: 현재 값 ± step
 * - snap=true: `+`는 현재 값보다 큰 가장 가까운 step 배수, `-`는 작은 가장 가까운 step 배수
 * 결과는 min~max로 자르고 precision으로 반올림한다. 빈 칸(null)은 min에서 시작한다.
 */
export function stepValue(value: number | null, direction: 1 | -1, range: StepperRange): number {
  const { step, min, max, precision, snap } = range;
  const base = value ?? min;
  let next: number;
  if (snap) {
    const ratio = roundTo(base / step, RATIO_DIGITS);
    next = direction === 1 ? (Math.floor(ratio) + 1) * step : (Math.ceil(ratio) - 1) * step;
  } else {
    next = base + direction * step;
  }
  return roundTo(clamp(next, min, max), precision);
}

/** 경계에서는 해당 방향 버튼만 비활성 (IA 3.1절 "경계" 상태) */
export function canStep(value: number | null, direction: 1 | -1, range: StepperRange): boolean {
  if (value === null) return true;
  return direction === 1 ? value < range.max : value > range.min;
}

/** 직접 입력 문자열을 숫자로. `,`는 `.`으로 바꾼다(IA 5.1절). 빈 칸은 null, 숫자가 아니면 NaN */
export function parseDecimalInput(text: string): number | null {
  const normalized = text.trim().replace(/,/g, '.');
  if (normalized === '') return null;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(normalized)) return Number.NaN;
  return Number(normalized);
}

export type CommitResult =
  | { kind: 'value'; value: number; outOfRange: boolean }
  | { kind: 'empty' }
  | { kind: 'invalid' };

/**
 * 직접 입력 확정(blur·Enter). precision으로 반올림하고, clamp=true면 min~max로 자른다.
 * clamp=false면 자르지 않고 outOfRange로 알린다(체성분 입력).
 */
export function commitInput(
  parsed: number | null,
  range: Pick<StepperRange, 'min' | 'max' | 'precision'>,
  clampInput: boolean,
): CommitResult {
  if (parsed === null) return { kind: 'empty' };
  if (!Number.isFinite(parsed)) return { kind: 'invalid' };
  const rounded = roundTo(parsed, range.precision);
  if (clampInput) {
    const value = roundTo(clamp(rounded, range.min, range.max), range.precision);
    return { kind: 'value', value, outOfRange: false };
  }
  return { kind: 'value', value: rounded, outOfRange: rounded < range.min || rounded > range.max };
}

/** 단위 표기: 영문 단위(kg)는 띄우고, 한글 단위·%는 붙인다(IA 5.1절) */
export function withUnit(text: string, unit: string): string {
  if (!unit) return text;
  return /^[A-Za-z]/.test(unit) ? `${text} ${unit}` : `${text}${unit}`;
}

/** 초를 읽기 쉬운 단위로: 15 → `15초`, 90 → `1분 30초`, 3600 → `1시간` (버튼 접근성 이름용) */
export function spokenDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [h && `${h}시간`, m && `${m}분`, s && `${s}초`].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '0초';
}

// ---------------------------------------------------------------------------
// 항목별 기본 설정 (IA 3.1절 표, 3.1.1절 표). 화면 명세는 이 값을 따른다.

export interface NumberStepperPreset extends StepperRange {
  unit: string;
}

export const NUMBER_STEPPER_PRESETS = {
  weight: { step: 2.5, min: 0, max: RANGES.weight.max, precision: 2, unit: 'kg', snap: false },
  reps: { step: 1, min: 0, max: RANGES.reps.max, precision: 0, unit: '회', snap: false },
  rpe: { step: 0.5, min: RANGES.rpe.min, max: RANGES.rpe.max, precision: 1, unit: '', snap: false },
  targetSets: {
    step: 1,
    min: RANGES.targetSets.min,
    max: RANGES.targetSets.max,
    precision: 0,
    unit: '세트',
    snap: false,
  },
  bodyWeight: {
    step: 0.1,
    min: RANGES.weightKg.min,
    max: RANGES.weightKg.max,
    precision: 1,
    unit: 'kg',
    snap: false,
  },
  bodyFatPercent: {
    step: 0.1,
    min: RANGES.bodyFatPercent.min,
    max: RANGES.bodyFatPercent.max,
    precision: 1,
    unit: '%',
    snap: false,
  },
  skeletalMuscle: {
    step: 0.1,
    min: RANGES.skeletalMuscleKg.min,
    max: RANGES.skeletalMuscleKg.max,
    precision: 1,
    unit: 'kg',
    snap: false,
  },
} as const satisfies Record<string, NumberStepperPreset>;

/** DurationInput 용도별 설정. 값은 초, precision은 항상 0 */
export const DURATION_PRESETS = {
  /** 루틴 목표 시간 (S-06) 0:05 ~ 60:00 */
  targetDuration: { step: 5, min: 5, max: RANGES.targetDurationSec.max, precision: 0, snap: false },
  /** 세트 시간 (S-08) 0:00 ~ 1440:00, 빈 칸 허용 */
  setDuration: { step: 15, min: 0, max: RANGES.durationSec.max, precision: 0, snap: false },
  /** 휴식 시간 (S-16, 휴식 타이머) 0:10 ~ 10:00, 15초 단위 snap */
  rest: { step: 15, min: RANGES.restSec.min, max: RANGES.restSec.max, precision: 0, snap: true },
} as const satisfies Record<string, StepperRange>;
