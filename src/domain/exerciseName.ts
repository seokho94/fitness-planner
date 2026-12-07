// 운동 이름 규칙 (T3 2.2절). 폼과 ExerciseRepository가 함께 쓴다.
import { TEXT_LIMITS } from './constants';

// 제어 문자 U+0000~U+001F, U+007F
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

/** 저장 전 가공: 제어 문자 → 공백, NFC 정규화, 앞뒤 공백 제거, 안쪽 연속 공백 1칸 */
export function sanitizeExerciseName(name: string): string {
  return name.replace(CONTROL_CHARS, ' ').normalize('NFC').trim().replace(/\s+/g, ' ');
}

/** 글자 수. 코드 포인트 기준이다(이모지 1개 = 1자). */
export function exerciseNameLength(name: string): number {
  return [...name].length;
}

/** 가공한 이름이 길이 규칙(1~50자)을 지키는지 */
export function isValidExerciseName(sanitized: string): boolean {
  const length = exerciseNameLength(sanitized);
  const { min, max } = TEXT_LIMITS.exerciseName;
  return length >= min && length <= max;
}

/** 중복 판정 키. 공백·대소문자를 무시한다. */
export function normalizeName(name: string): string {
  return name.normalize('NFC').replace(/\s+/g, '').toLocaleLowerCase('ko');
}
