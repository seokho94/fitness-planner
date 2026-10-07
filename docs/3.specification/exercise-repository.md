# ExerciseRepository: 이름 중복·읽기 전용·기록 유형 잠금·연쇄 삭제

- 작업: FP-58 (상위: FP-38 운동 라이브러리)
- 작성일: 2026-10-07
- 기준 문서: [데이터 모델 v1.1](../1.architectur/mvp-design/data-model-v1.md)(T1) 1.3·2.1·4.3·8.2절, [운동 라이브러리 명세](../2.feature/mvp-spec/exercise-library.md)(T3) 2.2·2.3·7·8장

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/data/repositories/exerciseRepository.ts` | `ExerciseRepository` 인터페이스, `ExerciseFilter`, `ExerciseInput` |
| `src/data/dexie/exerciseRepository.ts` | `DexieExerciseRepository` |
| `src/domain/exerciseName.ts` | `sanitizeExerciseName()`, `normalizeName()`, `exerciseNameLength()`, `isValidExerciseName()` (T3 2.2절) |
| `src/domain/errors.ts` | `ExerciseValidationError`, `ExerciseNotFoundError` 추가 (T1 8.2절 목록 밖) |

## 2. 메서드

| 메서드 | 동작 | 오류 |
| --- | --- | --- |
| `list(filter?)` | 살아 있는 운동 전체를 읽어 메모리에서 거른다. `muscles`(주 부위)·`equipments`는 그룹 안 OR, 그룹 사이 AND, 빈 배열은 전체. 정렬은 `Intl.Collator('ko', { sensitivity: 'base', numeric: true })`, 같으면 `id` 오름차순 | — |
| `getById(id, { includeDeleted })` | 기본은 살아 있는 운동만 | — |
| `save(input)` | `id`가 없으면 `isCustom=true`로 생성, 있으면 수정. 이름은 가공(제어 문자→공백, NFC, trim, 연속 공백 1칸) 후 코드 포인트 1~50자. 바뀐 값이 없으면 쓰지 않고 그대로 돌려준다 | `DuplicateExerciseNameError`, `BuiltInExerciseReadOnlyError`, `TrackingTypeLockedError`, `ExerciseValidationError`, `ExerciseNotFoundError` |
| `remove(id)` | Exercise soft delete + 참조하는 살아 있는 RoutineExercise를 같은 `deletedAt`으로 soft delete + 그 루틴의 남은 항목 `orderIndex`를 0부터 다시 매김(`updatedAt`도 같은 값). 한 `rw` 트랜잭션. 이미 삭제됐으면 그대로 돌려준다 | `BuiltInExerciseReadOnlyError`, `ExerciseInUseError`, `ExerciseNotFoundError` |
| `isTrackingTypeLocked(id)` | `workoutSets`·`routineExercises`의 `exerciseId` 인덱스로 참조(삭제 포함) 존재 여부 | — |

- 이름 중복은 살아 있는 모든 운동(기본 + 사용자 정의)과 `normalizeName`으로 비교하고 수정 시 자기 자신은 뺀다. 오류 메시지는 `이미 있는 운동이에요: {기존 이름}`.
- 수정 검사 순서: 없음 → `ExerciseNotFoundError`, 기본 운동 → `BuiltInExerciseReadOnlyError`, 삭제됨 → `ExerciseNotFoundError('이미 삭제된 운동이에요.')`, 기록 유형 변경 + 참조 → `TrackingTypeLockedError`, 필드 검증, 이름 중복.
- `ExerciseInUseError`: 이 운동의 살아 있는 WorkoutSet이 속한 세션 중 살아 있는 `IN_PROGRESS`가 있으면.
- 필드 검증은 `ExerciseBaseSchema`에서 `name`을 뺀 스키마 + 보조 부위 중복·주 부위 포함 검사. 이름 길이는 코드 포인트로 따로 센다(스키마의 UTF-16 길이를 쓰지 않음).

## 3. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/data/dexie/exerciseRepository.test.ts` | 인수 조건 5개(시드 이름 중복, 기본 운동 save·remove 거부, RoutineExercise 참조 시 잠금, 연쇄 삭제의 같은 `deletedAt`, 진행 중 세션 사용 시 삭제 거부) + 이름 가공·길이, 자기 이름 제외, 삭제 이름 재사용, 삭제된 세트도 잠금, 남은 항목 재번호, 목록 정렬·필터 |
| `src/domain/exerciseName.test.ts` | 가공·코드 포인트 길이·중복 키 |

## 4. 남은 확인 사항

- 작업 환경에 `node_modules`가 없어 테스트·타입 검사·lint를 직접 돌려 보지 못했다. 검증 단계(CI)에서 확인한다.
- 실행 취소(T3 7.3절 복원)는 이 작업 범위 밖이다. `remove()`가 돌려주는 `deletedAt`으로 같은 값을 가진 레코드를 찾아 되살리는 기능은 후속 작업에서 만든다.
