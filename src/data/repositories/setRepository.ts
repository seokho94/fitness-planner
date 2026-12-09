import type { UUID, WorkoutSession, WorkoutSet } from '../../domain/types';

/** 세트 값 변경. 넘긴 필드만 바꾼다. `reps`·`durationSec`의 0은 `null`로 저장한다(T1 2.6절). */
export type SetValuesPatch = Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'durationSec' | 'rpe'>>;

export interface PreviousRecord {
  /** 이전 기록 세션 */
  session: WorkoutSession;
  /** 그 세션에서 같은 운동의 살아 있는 완료 세트, `setOrder` 오름차순 */
  sets: WorkoutSet[];
}

/**
 * 진행 중 세션의 세트 저장소 (T1 2.6·4장, T6 4.3·4.5절). 쓰기는 모두 한 `rw` 트랜잭션이며,
 * 세트의 세션이 살아 있는 `IN_PROGRESS`가 아니면 `SessionNotInProgressError`,
 * 세트가 없거나 삭제됐으면 `SetNotFoundError`를 던진다.
 */
export interface SetRepository {
  /**
   * 블록의 마지막 세트(`setOrder` 최대)의 `weight`·`reps`·`durationSec`를 복사한 미완료 세트를 만든다.
   * 블록이 없으면 마지막 블록 뒤에 빈 세트로 만든다(T6 4.3.2절).
   */
  addSet(sessionId: UUID, exerciseId: UUID): Promise<WorkoutSet>;
  /**
   * 값을 바꾼다. 범위·기록 유형 규칙(T1 4.1·4.4절)과 완료 세트의 필수 값을 검사한다.
   * `completedAt`은 바꾸지 않는다.
   * - `SetValidationError`
   */
  update(setId: UUID, patch: SetValuesPatch): Promise<WorkoutSet>;
  /**
   * `values`를 반영해 완료하고(`completedAt=now`), 세션 `restTimerEndsAt = now + 휴식 시간`을 함께 저장한다.
   * 휴식 시간은 `restSec`가 10~600초면 그 값, 아니면 `Settings.defaultRestSec`(T6 4.4.5절).
   * - 필수 값 누락·범위 밖: `SetValidationError`
   */
  complete(setId: UUID, values?: SetValuesPatch, restSec?: number | null): Promise<WorkoutSet>;
  /** 완료를 해제한다. 휴식 타이머는 그대로 둔다(T6 4.3.2절). */
  uncomplete(setId: UUID): Promise<WorkoutSet>;
  /** soft delete하고 `setOrder`를 다시 매긴다. 블록이 비면 뒤 블록의 `exerciseOrder`도 당긴다. */
  remove(setId: UUID): Promise<WorkoutSet>;
  /** `remove()`를 되돌린다. 원래 자리에 넣고 뒤 세트(블록)를 민다. 살아 있는 세트면 그대로 돌려준다. */
  restore(setId: UUID): Promise<WorkoutSet>;
  /**
   * 이전 기록(T1 3.3절, T6 4.5.2절). 현재 세션과 삭제된 세트를 빼고 `completedAt`이 가장 늦은 세트의 세션을
   * 찾아, 그 세션에서 같은 운동의 완료 세트를 돌려준다. 없으면 `null`.
   */
  getPrevious(exerciseId: UUID, currentSessionId: UUID | null): Promise<PreviousRecord | null>;
  /** 세션들의 살아 있는 세트를 한 번에 읽는다(T7 4.1.3절 3번). 세션별 `setOrder` 순서는 보장하지 않는다 */
  listBySessions(sessionIds: readonly UUID[]): Promise<WorkoutSet[]>;
  /**
   * 한 운동의 살아 있는 완료 세트를 `[exerciseId+completedAt]` 인덱스로 `completedAt` 내림차순으로 읽는다
   * (T7 4.2절 운동별 히스토리). 소속 세션의 상태는 거르지 않는다.
   */
  listCompletedByExercise(exerciseId: UUID): Promise<WorkoutSet[]>;
}
