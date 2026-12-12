// 세트 행 입력 규칙 (T6 2.1절, 4.3.2·4.3.3절). 화면 없이 테스트한다.
import { RANGES } from '@/domain/constants';
import type { TrackingType } from '@/domain/enums';
import { SET_FIELDS_BY_TRACKING_TYPE } from '@/domain/schemas';
import type { WorkoutSet } from '@/domain/types';

export type SetValueField = 'weight' | 'reps' | 'durationSec';
export type SetValues = Pick<WorkoutSet, SetValueField>;

/** 기록 유형별 입력칸이자 완료 시 필수 칸, 화면 순서대로 */
export function setFieldsOf(trackingType: TrackingType): readonly SetValueField[] {
  return SET_FIELDS_BY_TRACKING_TYPE[trackingType];
}

/** 완료 시 필수 칸이 비었을 때 문구 (T6 4.3.3절) */
export const MISSING_VALUE_MESSAGES: Record<SetValueField, string> = {
  weight: '중량을 입력해 주세요',
  reps: '횟수를 1 이상 입력해 주세요',
  durationSec: '시간을 입력해 주세요',
};

/** 횟수·시간의 0은 빈 칸(`null`)이다. 중량 0은 그대로 둔다(T6 2.1절 빈 입력값 정책). */
export function normalizeSetValue(field: SetValueField, value: number | null): number | null {
  return field !== 'weight' && value === 0 ? null : value;
}

/** 완료 세트에 저장할 수 있는 값인지 (T1 4.4절 범위, 횟수·시간은 정수) */
export function isCompletableValue(field: SetValueField, value: number | null): value is number {
  if (value === null || !Number.isFinite(value)) return false;
  const { min, max } = RANGES[field];
  if (value < min || value > max) return false;
  return field === 'weight' || Number.isInteger(value);
}

/**
 * 같은 순번의 이전 기록 값을 placeholder로 쓴다(T6 4.5.2절). 현재 입력 규칙 범위를 벗어난 값은 쓰지 않는다(4.5.4절).
 */
export function placeholderValues(
  previous: SetValues | undefined,
  trackingType: TrackingType,
): Partial<Record<SetValueField, number>> {
  const result: Partial<Record<SetValueField, number>> = {};
  if (!previous) return result;
  for (const field of setFieldsOf(trackingType)) {
    const value = previous[field];
    if (isCompletableValue(field, value)) result[field] = value;
  }
  return result;
}

export interface CompletionDraft {
  /** 완료하며 저장할 값. 빈 필수 칸은 placeholder로 채운다 */
  values: Partial<SetValues>;
  /** 채울 수 없는 필수 칸, 화면 순서대로 */
  missing: SetValueField[];
}

/** 완료 체크 1·2단계 (T6 4.3.2절): 빈 필수 칸을 placeholder로 채우고 남은 빈 칸을 찾는다. */
export function completionDraft(
  shown: SetValues,
  placeholders: Partial<Record<SetValueField, number>>,
  trackingType: TrackingType,
): CompletionDraft {
  const values: Partial<SetValues> = {};
  const missing: SetValueField[] = [];
  for (const field of setFieldsOf(trackingType)) {
    const value = normalizeSetValue(field, shown[field]) ?? placeholders[field] ?? null;
    if (isCompletableValue(field, value)) values[field] = value;
    else missing.push(field);
  }
  return { values, missing };
}
