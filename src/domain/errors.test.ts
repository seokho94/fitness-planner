import { describe, expect, it } from 'vitest';
import {
  BuiltInExerciseReadOnlyError,
  DomainError,
  DuplicateExerciseNameError,
  DuplicateMeasuredOnError,
  ExerciseInUseError,
  SessionAlreadyInProgressError,
  SessionNotEditableError,
  SessionNotInProgressError,
  SetValidationError,
  TrackingTypeLockedError,
} from './errors';

const ERROR_CLASSES: Array<new () => DomainError> = [
  TrackingTypeLockedError,
  SessionAlreadyInProgressError,
  DuplicateExerciseNameError,
  ExerciseInUseError,
  BuiltInExerciseReadOnlyError,
  SessionNotInProgressError,
  SetValidationError,
  DuplicateMeasuredOnError,
  SessionNotEditableError,
];

describe('오류 클래스 (T1 8.2절)', () => {
  it('9개다', () => {
    expect(ERROR_CLASSES).toHaveLength(9);
  });

  it.each(ERROR_CLASSES)('%o는 자기 클래스에만 instanceof가 참이다', (ErrorClass) => {
    const error = new ErrorClass();

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(DomainError);
    for (const Other of ERROR_CLASSES) {
      expect(error instanceof Other).toBe(Other === ErrorClass);
    }
  });

  it('name은 클래스 이름이고 기본 메시지가 있다', () => {
    const error = new SetValidationError();

    expect(error.name).toBe('SetValidationError');
    expect(error.message).not.toBe('');
  });

  it('메시지를 바꿔 만들 수 있다', () => {
    expect(new SetValidationError('완료한 세트에는 횟수가 필요해요').message).toBe(
      '완료한 세트에는 횟수가 필요해요',
    );
  });
});
