# SessionRepository·SetRepository: 세션 시작·종료·복원, 세트 기록·이전 기록

- 작업: FP-65 (상위: FP-40 운동 세션 기록)
- 작성일: 2026-12-08
- 기준 문서: [데이터 모델 v1.1](../1.architectur/mvp-design/data-model-v1.md)(T1) 2.5·2.6·3.3·4.1·4.2·4.4·7·8.2절, [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 4.1~4.7절, 6장

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/data/repositories/sessionRepository.ts` | `SessionRepository` 인터페이스, `StartSessionInput`, `InProgressSessions`, `AddExercisesResult`, `RemovedExercise`, `SessionDetail` |
| `src/data/repositories/setRepository.ts` | `SetRepository` 인터페이스, `SetValuesPatch`, `PreviousRecord` |
| `src/data/dexie/sessionRepository.ts` | `DexieSessionRepository` |
| `src/data/dexie/setRepository.ts` | `DexieSetRepository` |
| `src/data/dexie/sessionSets.ts` | 두 저장소가 함께 쓰는 `requireInProgress()`(상태 검사), `renumberSession()`(순서 정리), `aliveSets()`, `softDeleted()` |
| `src/domain/errors.ts` | `SetValidationError`에 `issues` 추가. `SessionNotFoundError`, `SetNotFoundError` 추가(T1 8.2절 목록 밖) |

F-WS-12의 `updateCompleted()`·`remove()`는 S20 범위라 넣지 않았다.

## 2. SessionRepository

| 메서드 | 동작 | 오류 |
| --- | --- | --- |
| `start({ routineId })` | 살아 있는 `IN_PROGRESS` 검사 → 세션 생성(`startedAt=now`, `note=''`). 루틴 기반이면 살아 있는 RoutineExercise를 `orderIndex` 순으로 읽어 `exerciseOrder`를 0부터 연속으로 매기고, 항목마다 `targetSets`개의 미완료 세트를 T1 4.2절대로 채운다 | `SessionAlreadyInProgressError`, `RoutineNotFoundError` |
| `getInProgress()` | 살아 있는 `IN_PROGRESS`를 `startedAt` 최신순으로 정렬해 `{ session, others }`. 없으면 `null` | — |
| `addExercises(sessionId, ids)` | 입력 순서대로 `exerciseOrder = 최댓값 + 1, …`, 운동마다 빈 세트 1개. 이미 있는 운동·입력 중복·없거나 삭제된 운동은 `skippedExerciseIds`로 돌려준다(T6 4.2.4절) | `SessionNotInProgressError` |
| `removeExercise(sessionId, exerciseId)` | 블록 세트를 같은 `deletedAt`으로 지우고 순서 정리. 실행 취소용 `RemovedExercise`를 돌려준다 | `SessionNotInProgressError` |
| `restoreExercise(removed)` | 같은 `deletedAt`의 세트를 원래 `exerciseOrder` 자리에 되살리고 뒤 블록을 민다. 그사이 같은 운동을 다시 추가했으면 아무것도 하지 않고 `[]` | `SessionNotInProgressError` |
| `setRestTimer(sessionId, endsAt)` | `restTimerEndsAt` 저장(`null`이면 지움) | `SessionNotInProgressError` |
| `finish(sessionId)` | 미완료 세트 soft delete → 남은 세트 순서 정리 → `COMPLETED`, `endedAt=now`(시계가 되돌려져 `startedAt`보다 이르면 `startedAt`), `restTimerEndsAt=null` | `SessionNotInProgressError` |
| `cancel(sessionId)` | 세션·살아 있는 세트를 같은 `deletedAt`으로 지우고 `restTimerEndsAt=null`. `status`는 남긴다 | `SessionNotInProgressError` |
| `restore(sessionId)` | 세션과 같은 `deletedAt`의 세트를 되살린다. 직전 `status`가 `IN_PROGRESS`일 때만 진행 중 1개 검사. 살아 있는 세션이면 그대로 돌려준다 | `SessionAlreadyInProgressError`, `SessionNotFoundError` |
| `getDetail(sessionId, { includeDeleted })` | 세션 + 세트(`exerciseOrder`, `setOrder` 순) + 운동(삭제된 운동 포함, 블록 순). 삭제된 세션은 같은 `deletedAt`의 세트 | — |

- 미리 채우기에서 세트 범위(T1 2.6절)에 맞지 않는 목표값은 `null`로 둔다(T6 4.1.3절). 범위 밖 `targetSets`는 기본값 3을 쓴다. 운동 레코드가 없는 항목은 건너뛴다.
- `finish()`에서 완료 세트가 0개면 `cancel()`과 같이 세션과 세트를 지우고 그 세션(`deletedAt` 있음)을 돌려준다(T1 7.1절 "완료 세트 0개로 종료 → Deleted"). `COMPLETED`이면서 세트가 0개인 세션은 만들지 않는다.

## 3. SetRepository

| 메서드 | 동작 | 오류 |
| --- | --- | --- |
| `addSet(sessionId, exerciseId)` | 블록 마지막 세트(`setOrder` 최대)의 `weight`·`reps`·`durationSec`를 복사한 미완료 세트를 `setOrder + 1`로. 블록이 없으면 마지막 블록 뒤에 빈 세트 | `SessionNotInProgressError` |
| `update(setId, patch)` | 넘긴 필드만 바꾼다. `reps`·`durationSec`의 0 → `null`. 범위(`WorkoutSetBaseSchema`)·기록 유형 규칙(`checkSetTrackingFields`) 검사. 완료 세트의 필수 값을 비우면 거부. `completedAt`은 바꾸지 않는다 | `SetValidationError`, `SetNotFoundError`, `SessionNotInProgressError` |
| `complete(setId, values?, restSec?)` | `values` 반영 + `isCompleted=true`, `completedAt=now` + 검사 + 세션 `restTimerEndsAt = now + 휴식 시간`. 휴식 시간은 `restSec`가 10~600초 정수면 그 값, 아니면 `Settings.defaultRestSec`(Settings가 없으면 90) | 위와 같음 |
| `uncomplete(setId)` | `isCompleted=false`, `completedAt=null`. 타이머는 그대로 | `SetNotFoundError`, `SessionNotInProgressError` |
| `remove(setId)` | soft delete 후 순서 정리. 블록이 비면 뒤 블록의 `exerciseOrder`도 당겨진다 | `SetNotFoundError`, `SessionNotInProgressError` |
| `restore(setId)` | 블록이 남아 있으면 그 블록의 지금 자리, 없으면 원래 `exerciseOrder` 자리에 넣고 원래 `setOrder` 자리로 되살린다. 살아 있는 세트면 그대로 | `SetNotFoundError`, `SessionNotInProgressError` |
| `getPrevious(exerciseId, currentSessionId)` | `[exerciseId+completedAt]`를 역순으로 읽어 `deletedAt=null`이고 현재 세션이 아닌 첫 세트의 세션을 찾고, 그 세션에서 같은 운동의 살아 있는 완료 세트를 `setOrder` 순으로 `{ session, sets }`. 없으면 `null` | — |

- `SetValidationError.issues`의 path는 `weight`·`reps`·`durationSec`·`rpe`(운동 레코드가 없으면 `exerciseId`)다. 메시지는 첫 issue다.

## 4. 순서 정리 (`renumberSession`)

세션의 살아 있는 세트를 블록(같은 `exerciseId`)으로 묶어, 블록 안은 `setOrder`, 블록 사이는 `exerciseOrder`의 현재 값으로 정렬한 뒤 0부터 연속으로 다시 매긴다. 바뀐 세트만 `updatedAt`과 함께 저장한다. 되살릴 세트는 `원래 순서 - 0.5`로 넘겨 원래 자리 앞에 끼워 넣는다. 세트 삭제·운동 삭제·종료·두 복원이 모두 이 함수를 쓴다.

## 5. 트랜잭션과 상태 검사

- 모든 쓰기는 `rw` 트랜잭션 하나다. 세트 완료는 `workoutSets`·`workoutSessions`·`exercises`·`settings`를 한 트랜잭션으로 묶어 세트와 타이머가 함께 저장되거나 함께 실패한다.
- 세션·세트 쓰기는 먼저 `requireInProgress()`로 세션이 살아 있는 `IN_PROGRESS`인지 확인한다. 아니면 `SessionNotInProgressError`.

## 6. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/data/dexie/sessionRepository.test.ts` | 진행 중일 때 시작 거부, T1 4.2절 미리 채우기(6세트), `orderIndex` 빈 번호·삭제 항목, 규칙 밖 목표값, `getInProgress` 2개 이상, 운동 추가·건너뛰기, 운동 삭제·복원, 종료(미완료 soft delete, `COMPLETED`, `endedAt`, 순서 정리), 완료 0개 종료, 시계 역행, 취소·복원·복원 거부, `COMPLETED` 복원, `getDetail` |
| `src/data/dexie/setRepository.test.ts` | 세트 추가 값 복사, `reps`·`durationSec` 0 → `null`, 유형 밖·범위 밖 거부, 완료 세트 필수 값 비우기 거부, `reps=null` 완료 거부, 유형별 완료, `restTimerEndsAt = 완료 시각 + 90초`, `defaultRestSec`·`restSec` 적용, 완료 해제, 세트 삭제·복원 재정렬, 블록 마지막 세트 삭제·복원, 이전 기록(현재 세션·삭제 제외, `setOrder` 순) |

## 7. 남은 확인 사항

- 작업 환경에 `node_modules`가 없어 테스트·타입 검사·lint를 직접 돌려 보지 못했다. 검증 단계에서 확인한다.
- 블록 수 30개(T6 4.2.3절)·블록당 세트 20개(T6 4.3.3절) 제한은 화면이 버튼을 비활성으로 막는 규칙이라 저장소에서는 검사하지 않는다.
- 런타임(`src/app/runtime.ts`)에 두 저장소를 등록하는 일은 화면 작업에서 한다.
