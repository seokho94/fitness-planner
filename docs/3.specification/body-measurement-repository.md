# BodyMeasurementRepository와 체성분 폼 스키마

- 작업: FP-76 (상위: FP-42 체중·체성분 기록)
- 작성일: 2026-10-07
- 기준 문서: [체중·체성분 명세](../2.feature/mvp-spec/body-measurement.md)(T8) 2~4장, [데이터 모델 v1.1](../1.architectur/mvp-design/data-model-v1.md)(T1) 2.7절·8장

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/schemas/bodyMeasurementForm.ts` | `checkBodyMeasurementInput()`, `bodyMeasurementFormSchema(today)`, `BODY_MEASUREMENT_MESSAGES`, `BodyMeasurementInput`·`BodyMeasurementFormValues` 타입 |
| `src/data/repositories/bodyMeasurementRepository.ts` | `BodyMeasurementRepository` 인터페이스, `MeasuredOnRange`, `SaveBodyMeasurementOptions` |
| `src/data/dexie/bodyMeasurementRepository.ts` | `DexieBodyMeasurementRepository` |
| `src/domain/errors.ts` | `BodyMeasurementValidationError`(`issues` 포함), `BodyMeasurementNotFoundError` 추가 (T1 8.2절 목록 밖) |

## 2. 검증 (T8 2.3절)

폼 스키마와 Repository가 같은 함수 `checkBodyMeasurementInput(values, today)`를 쓴다. 이슈마다 `path`, `rule`(규칙 번호), `message`를 담는다. Zod 스키마에서는 `params.rule`에 규칙 번호가 들어간다.

| 규칙 | 필드 | 내용 |
| --- | --- | --- |
| V-1 | `measuredOn` | 비었거나 없는 날짜 |
| V-3 | `measuredOn` | `2000-01-01` 미만 |
| V-2 | `measuredOn` | `today` 초과 (오늘은 허용) |
| V-5·V-6 | `weightKg` | 필수, 20~300 |
| V-7 | `bodyFatPercent` | 비었거나 1~75 |
| V-8 | `skeletalMuscleKg` | 비었거나 5~100 |
| V-9 | `skeletalMuscleKg` | 체중 이하 |
| V-10 | `skeletalMuscleKg` | `weightKg × bodyFatPercent / 100 + skeletalMuscleKg ≤ weightKg`. 반올림 없음. V-9에 걸리면 보고하지 않음. 문구에 체지방량(소수 첫째 자리) 포함 |
| V-11a | `weightKg`, `skeletalMuscleKg` | 소수 둘째 자리까지 |
| V-11b | `bodyFatPercent` | 소수 첫째 자리까지 (예: `15.25` 거부) |
| V-12 | `note` | 앞뒤 공백을 지운 뒤 200자 이하 |

- 한 필드에서는 첫 위반 하나만 보고한다(측정일 V-1 → V-3 → V-2, 숫자는 범위 → 자릿수 → 교차 검증 순).
- V-9·V-10은 관련 값이 범위·자릿수를 모두 통과했을 때만 검사한다.
- 폼 스키마는 통과하면 메모를 trim한 `BodyMeasurementInput`을 돌려준다. 알 수 없는 키(체지방량 등)는 버린다.
- V-4(같은 날짜)는 조회가 필요하므로 Repository에서 검사한다.

## 3. BodyMeasurementRepository

| 메서드 | 동작 |
| --- | --- |
| `list({ from?, to? })` | `measuredOn` 인덱스 `between`(양 끝 포함, 빈 쪽은 열림) 후 살아 있는 것만, 오름차순 |
| `getById(id, { includeDeleted })` | `EntityStore.getById` |
| `getByDate(measuredOn)` | 그 날짜의 살아 있는 기록 |
| `getLatest()` | `orderBy('measuredOn').reverse()`에서 첫 살아 있는 기록 (홈 최근 체중) |
| `save(input, { id?, overwrite? })` | 아래 |
| `remove(id)` | soft delete (`EntityStore.softDelete`) |

`save()` 처리 순서 (T8 3.2절):

1. 입력에서 저장 필드 5개만 골라낸다(체지방량 등 다른 키는 저장하지 않음, T8 4.2절). 메모는 trim한다.
2. `checkBodyMeasurementInput(fields, 오늘)` 위반이 있으면 `BodyMeasurementValidationError`(첫 문구, `issues` 전체). 오늘은 주입한 clock의 로컬 날짜다.
3. 하나의 `rw` 트랜잭션에서 같은 날짜의 살아 있는 다른 기록(`id !== options.id`)을 찾는다.
   - **수정**(`id` 있음): 대상이 없거나 삭제됐으면 `BodyMeasurementNotFoundError`. 같은 날짜 기록이 있으면 `overwrite`와 관계없이 `DuplicateMeasuredOnError`(V-4, 합치지 않음). 아니면 `id`·`createdAt` 유지, `updatedAt` 갱신.
   - **새 측정**: 같은 날짜 기록이 있으면 `overwrite`가 아니면 `DuplicateMeasuredOnError`, `overwrite`면 그 기록을 폼 값으로 바꾼다(`id`·`createdAt` 유지, 비운 선택 항목은 `null`). 없으면 새로 만든다.
   - 삭제된 기록과 같은 날짜는 중복으로 보지 않는다.

## 4. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/domain/schemas/bodyMeasurementForm.test.ts` | V-1~V-12 경계, 체중 70·체지방률 30%·골격근 50 → V-10, 체지방률 15.25 → V-11b, V-10 문구, 체지방량 키 제거 |
| `src/data/dexie/bodyMeasurementRepository.test.ts` | 같은 날짜 두 번 저장 → `DuplicateMeasuredOnError`, `overwrite` → 살아 있는 1건(id·createdAt 유지), 수정 시 날짜 충돌, 검증 오류, soft delete, `getLatest()`가 삭제 제외 최신 `measuredOn`, `list()` 범위·정렬 |

## 5. 남은 확인 사항

- 작업 환경에 `node_modules`가 없어 테스트·타입 검사를 직접 돌려 보지 못했다. 검증 단계(CI)에서 확인한다.
- 삭제 실행 취소(복원)와 "같은 날짜에 새 기록이 있으면 되살리지 않음"(T8 3.1절)은 S-14/S-15 화면 작업에서 `restore()`로 추가한다.
