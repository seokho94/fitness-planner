// 도메인 오류 클래스 (T1 데이터 모델 8.2절). 화면은 instanceof로 구분해 처리한다.

/** 도메인 규칙 위반 오류의 공통 부모 */
export abstract class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** 참조가 있는 운동의 trackingType 변경 (T1 4.3절) */
export class TrackingTypeLockedError extends DomainError {
  constructor(message = '기록이 있는 운동은 기록 유형을 바꿀 수 없습니다.') {
    super(message);
  }
}

/** 살아 있는 IN_PROGRESS 세션이 이미 있음 (T1 7.1절, 7.2절) */
export class SessionAlreadyInProgressError extends DomainError {
  constructor(message = '진행 중인 운동이 있어요.') {
    super(message);
  }
}

/** 살아 있는 운동끼리 이름 중복, 대소문자·공백 무시 (T1 2.1절) */
export class DuplicateExerciseNameError extends DomainError {
  constructor(message = '같은 이름의 운동이 이미 있어요.') {
    super(message);
  }
}

/** 진행 중 세션에서 쓰고 있는 운동 삭제 (T1 1.3절) */
export class ExerciseInUseError extends DomainError {
  constructor(message = '진행 중인 운동에서 쓰고 있어 삭제할 수 없어요.') {
    super(message);
  }
}

/** 기본 운동(isCustom=false) 수정·삭제 (T1 1.3절, 4.3절) */
export class BuiltInExerciseReadOnlyError extends DomainError {
  constructor(message = '기본 운동은 수정하거나 삭제할 수 없어요.') {
    super(message);
  }
}

/** 대상 세션이 살아 있는 IN_PROGRESS가 아님 (T1 7.1절) */
export class SessionNotInProgressError extends DomainError {
  constructor(message = '진행 중인 세션이 아니에요.') {
    super(message);
  }
}

/** 수정·삭제할 지난 세션이 살아 있는 COMPLETED가 아님 (T1 7.1절, T6 5.3.3절) */
export class SessionNotEditableError extends DomainError {
  constructor(message = '삭제되었거나 수정할 수 없는 세션이에요.') {
    super(message);
  }
}

/** 기록 유형별 필수·null 규칙 또는 범위 위반 (T1 2.6절, 4.1절, 4.4절). `issues`의 path는 `weight`처럼 필드 이름이다. */
export class SetValidationError extends DomainError {
  readonly issues: ReadonlyArray<{ path: string; message: string }>;

  constructor(
    message = '세트 값이 올바르지 않아요.',
    issues: ReadonlyArray<{ path: string; message: string }> = [],
  ) {
    super(message);
    this.issues = issues;
  }
}

/** 살아 있는 체성분 기록끼리 measuredOn 중복 (T1 2.7절) */
export class DuplicateMeasuredOnError extends DomainError {
  constructor(message = '같은 날짜의 측정 기록이 이미 있어요.') {
    super(message);
  }
}

/** 운동 필드가 규칙 밖 (T1 2.1절, T3 2.2절). T1 8.2절 목록 밖이며 `ExerciseRepository.save()`가 던진다. */
export class ExerciseValidationError extends DomainError {
  constructor(message = '운동 정보가 올바르지 않아요.') {
    super(message);
  }
}

/** 수정·삭제할 운동이 없거나 이미 삭제됨 (T3 7.6절). T1 8.2절 목록 밖이며 `ExerciseRepository`가 던진다. */
export class ExerciseNotFoundError extends DomainError {
  constructor(message = '운동을 찾을 수 없어요.') {
    super(message);
  }
}

/**
 * 체성분 값이 T8 2.3절 검증 규칙(V-2·V-3·V-6~V-11b 등) 위반 (T1 2.7절, 8.1절).
 * T1 8.2절 목록 밖이며 `BodyMeasurementRepository.save()`가 던진다. `issues`에 필드별 위반을 담는다.
 */
export class BodyMeasurementValidationError extends DomainError {
  readonly issues: ReadonlyArray<{ path: string; rule: string; message: string }>;

  constructor(
    message = '측정 값이 올바르지 않아요.',
    issues: ReadonlyArray<{ path: string; rule: string; message: string }> = [],
  ) {
    super(message);
    this.issues = issues;
  }
}

/** 수정·삭제 대상 체성분 기록이 없거나 이미 삭제됨. T1 8.2절 목록 밖이며 `BodyMeasurementRepository.save()`가 던진다. */
export class BodyMeasurementNotFoundError extends DomainError {
  constructor(message = '측정 기록을 찾을 수 없어요.') {
    super(message);
  }
}

/**
 * 루틴·루틴 항목이 T1 2.2·2.3절, T5 4.6절 규칙 위반. `issues`의 path는 `name`, `items.1.targetReps`처럼 쓴다.
 * T1 8.2절 목록 밖이며 `RoutineRepository.save()`가 던진다.
 */
export class RoutineValidationError extends DomainError {
  readonly issues: ReadonlyArray<{ path: string; message: string }>;

  constructor(
    message = '루틴 정보가 올바르지 않아요.',
    issues: ReadonlyArray<{ path: string; message: string }> = [],
  ) {
    super(message);
    this.issues = issues;
  }
}

/** 루틴 항목이 없거나 삭제된 운동을 가리킴 (T5 4.6·4.7절). T1 8.2절 목록 밖이며 `RoutineRepository.save()`가 던진다. */
export class RoutineExerciseUnavailableError extends DomainError {
  readonly exerciseIds: readonly string[];

  constructor(
    exerciseIds: readonly string[] = [],
    message = '삭제된 운동이 있어요. 빼고 저장해 주세요.',
  ) {
    super(message);
    this.exerciseIds = exerciseIds;
  }
}

/** 수정·삭제·배정할 루틴이 없거나 이미 삭제됨 (T5 4.7·5.5절). T1 8.2절 목록 밖이며 `RoutineRepository`·`WeeklyPlanRepository`가 던진다. */
export class RoutineNotFoundError extends DomainError {
  constructor(message = '삭제된 루틴이에요.') {
    super(message);
  }
}

/** 되살릴 요일 배정이 없음 (T5 5.4절). T1 8.2절 목록 밖이며 `WeeklyPlanRepository.restore()`가 던진다. */
export class WeeklyPlanNotFoundError extends DomainError {
  constructor(message = '요일 배정을 찾을 수 없어요.') {
    super(message);
  }
}

/** 복원할 세션이 없음 (T1 7.1절). T1 8.2절 목록 밖이며 `SessionRepository.restore()`가 던진다. */
export class SessionNotFoundError extends DomainError {
  constructor(message = '세션을 찾을 수 없어요.') {
    super(message);
  }
}

/** 대상 세트가 없거나 이미 삭제됨 (T6 4.3절). T1 8.2절 목록 밖이며 `SetRepository`가 던진다. */
export class SetNotFoundError extends DomainError {
  constructor(message = '세트를 찾을 수 없어요.') {
    super(message);
  }
}

/** Settings 값이 범위 밖 (T1 2.8절). T1 8.2절 목록 밖이며 `SettingsRepository.update()`가 던진다. */
export class SettingsValidationError extends DomainError {
  constructor(message = '설정 값이 올바르지 않아요.') {
    super(message);
  }
}
