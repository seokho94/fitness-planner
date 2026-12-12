import type { Exercise, IsoDateTime, UUID, WorkoutSession, WorkoutSet } from '../../domain/types';
import type { QueryOptions } from './common';

export interface StartSessionInput {
  /** 루틴 기반이면 루틴 id, 빈 세션이면 `null` */
  routineId: UUID | null;
}

/** `startedAt` 범위. `from`은 포함, `to`는 포함하지 않는다 */
export interface StartedAtRange {
  from: IsoDateTime;
  to: IsoDateTime;
}

export interface InProgressSessions {
  /** 복구 대상. `startedAt`이 가장 늦은 진행 중 세션 */
  session: WorkoutSession;
  /** 나머지 진행 중 세션(데이터 손상 시에만 생김, T6 4.7.5절). `startedAt` 최신순 */
  others: WorkoutSession[];
}

export interface AddExercisesResult {
  /** 새로 만든 빈 세트. 추가한 운동마다 1개, 입력 순서대로 */
  sets: WorkoutSet[];
  /** 이미 세션에 있거나, 입력에서 중복되거나, 없거나 삭제된 운동이라 건너뛴 id (T6 4.2.4절) */
  skippedExerciseIds: UUID[];
}

/** `removeExercise()`가 돌려주는 실행 취소 정보 */
export interface RemovedExercise {
  sessionId: UUID;
  exerciseId: UUID;
  /** 함께 지운 세트의 `deletedAt` */
  deletedAt: IsoDateTime;
  setIds: UUID[];
}

/** 지난 세션 수정 초안의 세트 1개 (T6 5.3.3절) */
export interface CompletedSetDraft {
  /** 기존 세트 id. `null`이면 새로 추가하는 세트 */
  id: UUID | null;
  exerciseId: UUID;
  weight: number | null;
  reps: number | null;
  durationSec: number | null;
  rpe: number | null;
}

/** `updateCompleted()`에 넘기는 수정 초안 (T6 5.3.2·5.3.3절) */
export interface CompletedSessionDraft {
  startedAt: IsoDateTime;
  endedAt: IsoDateTime;
  /** 남길 세트. 블록 순서, 블록 안에서는 세트 순서대로 */
  sets: CompletedSetDraft[];
  /** 초안에서 지운 기존 세트 id */
  removedSetIds: UUID[];
}

export interface SessionDetail {
  session: WorkoutSession;
  /** `exerciseOrder`, `setOrder` 오름차순. 삭제된 세션이면 세션과 같은 `deletedAt`의 세트 */
  sets: WorkoutSet[];
  /** 세트가 가리키는 운동(삭제된 운동 포함), 블록 순서대로. 레코드가 없는 운동은 빠진다 */
  exercises: Exercise[];
}

/** 운동 세션 저장소 (T1 2.5·7장, T6 6장). 쓰기는 모두 한 `rw` 트랜잭션이다. */
export interface SessionRepository {
  /**
   * 세션을 시작한다(T6 4.1.2·4.2.2절). 루틴 기반이면 살아 있는 RoutineExercise마다 `targetSets`개의
   * 미완료 세트를 T1 4.2절대로 미리 채운다. 규칙에 어긋난 목표값은 빈 칸(`null`)으로 둔다.
   * - 살아 있는 진행 중 세션이 있음: `SessionAlreadyInProgressError`
   * - 루틴이 없거나 삭제됨: `RoutineNotFoundError`
   */
  start(input: StartSessionInput): Promise<WorkoutSession>;
  /** 살아 있는 진행 중 세션. 없으면 `null` */
  getInProgress(): Promise<InProgressSessions | null>;
  /** `startedAt`이 범위 안인 살아 있는 `COMPLETED` 세션, `startedAt` 오름차순 (T5 1.2절 날짜의 완료) */
  listCompleted(range: StartedAtRange): Promise<WorkoutSession[]>;
  /** 살아 있는 `COMPLETED` 세션 중 가장 이른 `startedAt`. 없으면 `null` (T7 3.1절 `all` 기간의 시작) */
  getFirstCompletedStartedAt(): Promise<IsoDateTime | null>;
  /** 살아 있는 `COMPLETED` 세션 중 최근 `limit`개, `startedAt` 내림차순 (T7 4.1.3절 S-11 목록) */
  listRecentCompleted(limit: number): Promise<WorkoutSession[]>;
  /** id로 세션을 한 번에 읽는다. 없는 id는 빠지고, 삭제된 세션도 돌려준다(집계 판정은 호출하는 쪽) */
  listByIds(ids: readonly UUID[]): Promise<WorkoutSession[]>;
  /**
   * 운동마다 빈 미완료 세트 1개를 `exerciseOrder = 현재 최댓값 + 1, + 2, …`로 만든다(T6 4.2.2절).
   * - 세션이 살아 있는 진행 중이 아님: `SessionNotInProgressError`
   */
  addExercises(sessionId: UUID, exerciseIds: readonly UUID[]): Promise<AddExercisesResult>;
  /**
   * 운동 블록의 살아 있는 세트를 같은 `deletedAt`으로 지우고 `exerciseOrder`를 0부터 다시 매긴다(T6 4.2.2절).
   * - `SessionNotInProgressError`
   */
  removeExercise(sessionId: UUID, exerciseId: UUID): Promise<RemovedExercise>;
  /**
   * `removeExercise()`를 되돌린다. 블록을 원래 순서에 넣고 뒤 블록을 민다. 그사이 같은 운동을 다시
   * 추가했으면 되살리지 않고 빈 배열을 돌려준다.
   * - `SessionNotInProgressError`
   */
  restoreExercise(removed: RemovedExercise): Promise<WorkoutSet[]>;
  /**
   * 휴식 타이머 종료 예정 시각을 저장한다(T6 4.4절, 5.2절). `null`이면 타이머 없음.
   * - `SessionNotInProgressError`
   */
  setRestTimer(sessionId: UUID, endsAt: IsoDateTime | null): Promise<WorkoutSession>;
  /**
   * 세션을 종료한다(T1 7.1절, T6 4.6.3절). 미완료 세트를 soft delete하고 남은 세트 순서를 다시 매긴 뒤
   * `status=COMPLETED`, `endedAt=now`(시계가 되돌려졌으면 `startedAt`), `restTimerEndsAt=null`.
   * 완료 세트가 0개면 `cancel()`과 같이 세션과 세트를 soft delete하고 그 세션을 돌려준다(`deletedAt`이 있음).
   * - `SessionNotInProgressError`
   */
  finish(sessionId: UUID): Promise<WorkoutSession>;
  /**
   * 세션과 살아 있는 세트를 같은 `deletedAt`으로 지우고 `restTimerEndsAt=null`(T6 4.6.4절).
   * - `SessionNotInProgressError`
   */
  cancel(sessionId: UUID): Promise<WorkoutSession>;
  /**
   * 삭제된 세션과 같은 `deletedAt`의 세트를 되살린다(T1 7.1절 복원). `status`는 그대로 둔다.
   * 살아 있는 세션이면 그대로 돌려준다.
   * - `IN_PROGRESS` 세션을 되살리는데 다른 진행 중 세션이 있음: `SessionAlreadyInProgressError`
   * - 세션이 없음: `SessionNotFoundError`
   */
  restore(sessionId: UUID): Promise<WorkoutSession>;
  /**
   * 지난 세션을 수정한다(T1 7.1절, T6 5.3.3절). 시각을 바꾸고 세트를 수정·추가·삭제한 뒤 `completedAt`을
   * 세션 시각 범위에 맞추고 `setOrder`·`exerciseOrder`를 다시 매긴다. 초안에 없는 세트(다른 탭이 추가)는 남기고,
   * 그사이 지워진 세트의 수정은 건너뛴다.
   * - 세션이 살아 있는 `COMPLETED`가 아님: `SessionNotEditableError`
   * - 세트 값이 규칙 밖: `SetValidationError`
   * - 시각 순서가 틀리거나(`startedAt <= endedAt <= now`) 남는 세트가 없음: `RangeError`(화면이 먼저 막는다)
   */
  updateCompleted(sessionId: UUID, draft: CompletedSessionDraft): Promise<WorkoutSession>;
  /**
   * 지난 세션과 살아 있는 세트를 같은 `deletedAt`으로 지운다(T6 5.3.4절). `status`는 `COMPLETED`로 남고,
   * 되살리기는 `restore()`다.
   * - `SessionNotEditableError`
   */
  remove(sessionId: UUID): Promise<WorkoutSession>;
  /** 세션 + 세트 + 운동. 기본은 살아 있는 세션만 (T6 6장, S-12) */
  getDetail(sessionId: UUID, options?: QueryOptions): Promise<SessionDetail | undefined>;
}
