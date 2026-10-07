// 체성분 입력 폼 검증 (T8 2.3절 V-1~V-12, T1 2.7절)
// 폼은 bodyMeasurementFormSchema(today)를, BodyMeasurementRepository.save()는
// checkBodyMeasurementInput()을 쓴다. 두 곳이 같은 규칙·문구를 쓰게 하려고 검사를 한 함수에 모은다.
// 체지방량은 입력·저장하지 않는다(T8 4.2절). 폼 값에도 필드를 두지 않는다.
import { z } from 'zod';
import { bodyFatMassKg } from '../calc';
import { MIN_MEASURED_ON, RANGES, TEXT_LIMITS, type NumberRange } from '../constants';
import { isLocalDate } from '../date';
import { formatBodyKg } from '../format';
import type { BodyMeasurement, LocalDate } from '../types';
import { hasMaxDecimals } from './common';
import type { FieldIssue } from './tracking';

/** T8 2.3절 검증 표의 규칙 번호 */
export type BodyMeasurementRule =
  | 'V-1'
  | 'V-2'
  | 'V-3'
  | 'V-5'
  | 'V-6'
  | 'V-7'
  | 'V-8'
  | 'V-9'
  | 'V-10'
  | 'V-11a'
  | 'V-11b'
  | 'V-12';

export interface BodyMeasurementIssue extends FieldIssue {
  path: BodyMeasurementField;
  rule: BodyMeasurementRule;
}

/** 저장할 입력 필드. 공통 필드와 체지방량은 없다. */
export type BodyMeasurementInput = Pick<
  BodyMeasurement,
  'measuredOn' | 'weightKg' | 'bodyFatPercent' | 'skeletalMuscleKg' | 'note'
>;

export type BodyMeasurementField = keyof BodyMeasurementInput;

/** 폼 값. 체중은 비어 있을 수 있다(V-5로 거른다). */
export type BodyMeasurementFormValues = Omit<BodyMeasurementInput, 'weightKg'> & {
  weightKg: number | null;
};

/** 저장 자릿수 (T8 2.1절, V-11a·V-11b) */
export const BODY_MEASUREMENT_DECIMALS = {
  weightKg: 2,
  bodyFatPercent: 1,
  skeletalMuscleKg: 2,
} as const;

/** 오류 문구 (T8 2.3절). V-11은 화면에서 자동 반올림하므로 Repository 오류용 문구다. */
export const BODY_MEASUREMENT_MESSAGES = {
  measuredOnRequired: '측정일을 선택해 주세요',
  measuredOnFuture: '미래 날짜는 선택할 수 없어요',
  measuredOnTooEarly: '2000년 1월 1일 이후 날짜를 선택해 주세요',
  weightRequired: '체중을 입력해 주세요',
  weightRange: '체중은 20.0~300.0 kg 사이로 입력해 주세요',
  bodyFatRange: '체지방률은 1.0~75.0% 사이로 입력해 주세요',
  muscleRange: '골격근량은 5.0~100.0 kg 사이로 입력해 주세요',
  muscleOverWeight: '골격근량은 체중보다 클 수 없어요',
  compositionOverWeight: (fatMassKg: number) =>
    `체지방량(${formatBodyKg(fatMassKg)})과 골격근량의 합이 체중보다 커요. 값을 확인해 주세요`,
  weightDecimals: '체중은 소수 둘째 자리까지 저장할 수 있어요',
  muscleDecimals: '골격근량은 소수 둘째 자리까지 저장할 수 있어요',
  bodyFatDecimals: '체지방률은 소수 첫째 자리까지 저장할 수 있어요',
  noteTooLong: `메모는 ${TEXT_LIMITS.measurementNote.max}자까지 입력할 수 있어요`,
} as const;

const M = BODY_MEASUREMENT_MESSAGES;

function inRange(value: number, range: NumberRange): boolean {
  return Number.isFinite(value) && value >= range.min && value <= range.max;
}

/**
 * T8 2.3절 V-1~V-12를 검사한다. `today`는 로컬 날짜(`YYYY-MM-DD`)다.
 * - V-9·V-10은 관련 값이 모두 범위·자릿수를 통과했을 때만 검사하고, V-9에 걸리면 V-10은 보고하지 않는다.
 * - V-10은 계산 중 반올림하지 않는다(T1 2.7절).
 * - 메모는 앞뒤 공백을 지운 뒤 길이를 잰다.
 */
export function checkBodyMeasurementInput(
  values: BodyMeasurementFormValues,
  today: LocalDate,
): BodyMeasurementIssue[] {
  const issues: BodyMeasurementIssue[] = [];
  const add = (path: BodyMeasurementField, rule: BodyMeasurementRule, message: string) =>
    issues.push({ path, rule, message });

  // 측정일: V-1, V-3, V-2
  const { measuredOn } = values;
  if (!isLocalDate(measuredOn)) add('measuredOn', 'V-1', M.measuredOnRequired);
  else if (measuredOn < MIN_MEASURED_ON) add('measuredOn', 'V-3', M.measuredOnTooEarly);
  else if (measuredOn > today) add('measuredOn', 'V-2', M.measuredOnFuture);

  // 체중: V-5, V-6, V-11a
  const { weightKg } = values;
  let weightOk = false;
  if (weightKg === null) add('weightKg', 'V-5', M.weightRequired);
  else if (!inRange(weightKg, RANGES.weightKg)) add('weightKg', 'V-6', M.weightRange);
  else if (!hasMaxDecimals(weightKg, BODY_MEASUREMENT_DECIMALS.weightKg)) {
    add('weightKg', 'V-11a', M.weightDecimals);
  } else weightOk = true;

  // 체지방률: V-7, V-11b
  const { bodyFatPercent } = values;
  let fatOk = false;
  if (bodyFatPercent !== null) {
    if (!inRange(bodyFatPercent, RANGES.bodyFatPercent)) add('bodyFatPercent', 'V-7', M.bodyFatRange);
    else if (!hasMaxDecimals(bodyFatPercent, BODY_MEASUREMENT_DECIMALS.bodyFatPercent)) {
      add('bodyFatPercent', 'V-11b', M.bodyFatDecimals);
    } else fatOk = true;
  }

  // 골격근량: V-8, V-11a, V-9, V-10
  const { skeletalMuscleKg } = values;
  if (skeletalMuscleKg !== null) {
    if (!inRange(skeletalMuscleKg, RANGES.skeletalMuscleKg)) {
      add('skeletalMuscleKg', 'V-8', M.muscleRange);
    } else if (!hasMaxDecimals(skeletalMuscleKg, BODY_MEASUREMENT_DECIMALS.skeletalMuscleKg)) {
      add('skeletalMuscleKg', 'V-11a', M.muscleDecimals);
    } else if (weightOk && weightKg !== null) {
      const fatMass = fatOk ? bodyFatMassKg({ weightKg, bodyFatPercent }) : null;
      if (skeletalMuscleKg > weightKg) {
        add('skeletalMuscleKg', 'V-9', M.muscleOverWeight);
      } else if (fatMass !== null && fatMass + skeletalMuscleKg > weightKg) {
        add('skeletalMuscleKg', 'V-10', M.compositionOverWeight(fatMass));
      }
    }
  }

  // 메모: V-12
  if (values.note.trim().length > TEXT_LIMITS.measurementNote.max) add('note', 'V-12', M.noteTooLong);

  return issues;
}

/**
 * 체성분 입력 폼 스키마 (T8 2.3절 "저장" 시점). 오늘 날짜에 따라 V-2 결과가 달라지므로 `today`를 받는다.
 * 통과하면 메모 앞뒤 공백을 지운 저장 입력(`BodyMeasurementInput`)을 돌려준다. 이슈의 `params.rule`에 규칙 번호를 넣는다.
 */
export function bodyMeasurementFormSchema(today: LocalDate) {
  return z
    .object({
      measuredOn: z.string(),
      weightKg: z.number().nullable(),
      bodyFatPercent: z.number().nullable(),
      skeletalMuscleKg: z.number().nullable(),
      note: z.string(),
    })
    .superRefine((values, ctx) => {
      for (const issue of checkBodyMeasurementInput(values, today)) {
        ctx.addIssue({
          code: 'custom',
          path: [issue.path],
          message: issue.message,
          params: { rule: issue.rule },
        });
      }
    })
    .transform(
      (values): BodyMeasurementInput => ({
        ...values,
        weightKg: values.weightKg as number, // V-5를 통과했으므로 null이 아니다
        note: values.note.trim(),
      }),
    );
}
