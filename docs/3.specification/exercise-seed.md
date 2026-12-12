# 기본 운동 시드 141개와 ensureSeed

- 작업: FP-57 (상위: FP-38 운동 라이브러리)
- 작성일: 2026-12-08
- 기준 문서: [기본 운동 시드 목록 v1](../1.architectur/mvp-design/exercise-seed.md)(T4) 1·4·5·6장, [운동 라이브러리 명세](../2.feature/mvp-spec/exercise-library.md)(T3) 3.3·3.5절, [앱 수명주기](../1.architectur/mvp-design/app-lifecycle.md)(LC) 2.2절 3단계

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/data/seed/exercises.v1.json` | T4 5장 표 141행. 파일 단위 `version: 1`, `seededAt: "2026-10-01T00:00:00.000Z"`(모든 행의 `createdAt`·`updatedAt`), 행마다 `id`·`code`·`name`·`nameEn`·`primaryMuscle`·`secondaryMuscles`·`equipment`·`trackingType`. 행 순서는 `#` 순서(1~141) |
| `src/data/seed/exerciseSeed.ts` | `EXERCISE_SEED`(JSON에 타입을 붙인 값), `toSeedExercise()`, `seedExercises()` |
| `src/data/dexie/ensureSeed.ts` | `ensureSeed(db)` |
| `src/app/runtime.ts` | `createAppRuntime`가 부트 3단계에 `ensureSeed(db)`를 기본으로 넘긴다. 옵션 `ensureSeed`로 바꿀 수 있다(테스트용) |

## 2. 동작

- `seedExercises()`는 행마다 `isCustom=false`, `createdAt`·`updatedAt`=`seededAt`, `deletedAt=null`을 붙이고 `code`·`nameEn`은 뺀 Exercise를 만든다(T4 4.2절, 6장).
- `ensureSeed(db)`: `exercises` 테이블 하나의 `rw` 트랜잭션에서 `bulkGet(시드 id)`로 읽고, 레코드가 없는 id만 `bulkAdd`한다. 넣은 개수를 돌려준다. 이미 있는 레코드는 soft delete된 것이어도 건드리지 않는다(T3 3.3절 "넣는 시점").
- 실패하면 reject하고, 부트가 `SEED_FAILED` 경고(용량 부족이면 `STORAGE_FULL`도)를 남긴 뒤 다음 단계로 넘어간다(기존 `bootstrap` 3단계 처리).
- JSON 값은 문자열로 읽히므로 열거값·형식 검사는 실행 중에 하지 않고 시드 단위 테스트가 맡는다(T3 3.3절 "검증").

## 3. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/data/seed/exerciseSeed.test.ts` | 141개, 유형별 95/29/17, 장비 8종 모두 1개 이상(T4 1장 개수와 같음), 13개 부위 2개 이상, 열거값 범위, 보조 부위 규칙, CARDIO 11개 모두 `DURATION`, 이름 가공·길이·`normalizeName` 중복 없음, `code` 형식·중복 없음, `id` UUID v7 형식·중복 없음, 번호 1~141과 #0(`SETTINGS_ID`) 미사용, 저장 형태(`ExerciseSchema` 통과, `code`·`nameEn` 없음), 대표 행 값 |
| `src/data/dexie/ensureSeed.test.ts` | AC-EX01-01(빈 DB에 141건), AC-EX01-02(두 번 실행해도 141건, 기존 레코드 그대로), AC-EX01-03(1건 지운 뒤 그 1건만 시드 고정값으로 다시 넣고 나머지는 그대로), 사용자 정의 운동과 함께 있을 때, 두 연결 동시 실행 |
| `src/app/runtime.test.ts` | 부트 직후 기본 운동 141건(AC-LC-8), 시드 실패 시 `SEED_FAILED`만 남기고 `ready` |

## 4. 남은 확인 사항

- 작업 환경에 `node_modules`가 없어 테스트·타입 검사·lint를 직접 돌려 보지 못했다. 검증 단계에서 확인한다. 시드 개수(전체·유형별·장비별)는 JSON을 검색해 T4 1장 값과 같은지 따로 확인했다.
- S-02의 "기본 운동이 없으면 `다시 시도` → `ensureSeed()` 재실행"(T3 3.5절)은 운동 목록 화면 작업에서 연결한다.
