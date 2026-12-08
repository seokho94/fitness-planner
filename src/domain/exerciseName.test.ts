import { describe, expect, it } from 'vitest';
import {
  exerciseNameLength,
  isValidExerciseName,
  normalizeName,
  sanitizeExerciseName,
} from './exerciseName';

describe('운동 이름 규칙 (T3 2.2절)', () => {
  it('앞뒤 공백을 지우고 안쪽 연속 공백을 1칸으로 줄인다', () => {
    expect(sanitizeExerciseName('  원암   케이블  로우 ')).toBe('원암 케이블 로우');
    expect(sanitizeExerciseName('\t바벨\t\t로우\n')).toBe('바벨 로우');
  });

  it('제어 문자는 공백으로 바꾼다', () => {
    expect(sanitizeExerciseName('바벨\u0000로우\u007f')).toBe('바벨 로우');
  });

  it('NFC로 정규화한다', () => {
    expect(sanitizeExerciseName('가')).toBe('가');
  });

  it('글자 수는 코드 포인트 기준이다', () => {
    expect(exerciseNameLength('💪'.repeat(50))).toBe(50);
    expect(isValidExerciseName('💪'.repeat(50))).toBe(true);
    expect(isValidExerciseName('가'.repeat(51))).toBe(false);
    expect(isValidExerciseName('')).toBe(false);
  });

  it('중복 판정 키는 공백·대소문자를 무시한다', () => {
    expect(normalizeName(' 벤치 프레스 ')).toBe(normalizeName('벤치프레스'));
    expect(normalizeName('Lat Pulldown')).toBe(normalizeName('lat pulldown'));
  });
});
