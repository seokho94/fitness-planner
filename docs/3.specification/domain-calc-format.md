# 도메인 계산·표시 형식 라이브러리 (FP-53)

UI와 독립된 순수 함수다. 계산 중에는 반올림하지 않고 표시할 때만 반올림한다(T1 1.2절, I-14).

- 근거: [T1 데이터 모델 5·6장](../1.architectur/mvp-design/data-model-v1.md#5-계산-규칙), [IA 5.1~5.3절](../1.architectur/mvp-design/ia-navigation.md#5-공통-ux-규칙), 사전조사 요약 C-3
- 표시 형식은 IA 5.1절이 `src/ui/format.ts`를 제안했지만, 작업 지시에 따라 UI 의존이 없는 `src/domain/format.ts`에 두었다. UI는 이 모듈을 그대로 쓴다.

## 1. 계산 (`src/domain/calc.ts`, T1 5장)

| 함수 | 내용 |
| --- | --- |
| `isAggregatedSession`, `isAggregatedSet`, `aggregatedSetsOf` | 집계 대상: 살아 있고 완료된 `NORMAL` 세트 + 살아 있는 `COMPLETED` 세션 |
| `setVolume(set, trackingType)` | `weight × reps`, `WEIGHT_REPS`만 (그 외 0) |
| `sessionSummary(session, sets, exercises)` | 세트 수, 볼륨, 총 횟수(`REPS_ONLY`), 총 운동 시간(`DURATION`), 세션 시간(초), 유형별 세트 수(줄 표시 여부 판단용) |
| `estimateOneRepMax(weight, reps)` | Epley. 1회 = 중량, 2~12회 = `weight × (1 + reps/30)`, 0kg·12회 초과는 `null` |
| `sessionOneRepMaxes`, `sessionOneRepMax` | 세션 안 운동별 세트 1RM 최댓값. 대상 없으면 결과 없음/`null` |
| `muscleFrequency(sessions, sets, exercises)` | 주 부위(`primaryMuscle`)만 세트당 +1, 횟수는 `DURATION` 제외. 기간 필터는 호출하는 쪽에서 |
| `bodyFatMassKg({ weightKg, bodyFatPercent })` | `weightKg × bodyFatPercent / 100`, 체지방률 없으면 `null` |

- 운동 정보는 `ReadonlyMap<UUID, { trackingType, primaryMuscle }>`로 넘긴다. 삭제된 운동도 과거 기록 집계에 필요하므로 포함한다. 정보가 없는 세트는 세트 수에만 들어간다.

## 2. 날짜 (`src/domain/date.ts`)

| 함수 | 내용 |
| --- | --- |
| `sessionLocalDate(session \| startedAt)` | `startedAt`을 로컬 시간대로 바꾼 `YYYY-MM-DD` (C-3) |
| `weekStartOf`, `weekEndOf`, `weekDatesOf` | 월요일 시작 주 (`WEEK_STARTS_ON = 1`, T1 6장) |

## 3. 표시 형식 (`src/domain/format.ts`, IA 5.1~5.3절)

| 함수 | 예 |
| --- | --- |
| `formatWeight` | `61.25 kg`, `60 kg` |
| `formatSetSummary` | `60 kg × 8회` |
| `formatVolume` | `1,080 kg` |
| `formatOneRepMax` | `116.7 kg`, `100.0 kg` |
| `formatBodyKg` / `formatBodyFatPercent` | `13.9 kg` / `18.5%` |
| `formatRpe`, `formatReps`, `formatSetCount` | `RPE 8.5`, `1,024회`, `18세트` |
| `formatDelta(value, kind)` | `+1.2 kg`, `-0.4 kg`, `0.0 kg`, `+1,340 kg` (자릿수는 `kind` 지표 형식) |
| `formatDate` / `formatRecentDate` | `9월 29일 (화)`, `2025년 12월 30일 (화)` / `오늘`, `어제` |
| `formatShortDate`, `formatMonthTitle`, `formatDateRange`, `formatTime` | `10/1`, `2026년 10월`, `9월 28일 ~ 10월 4일`, `19:30` |
| `formatTimer` | `01:30`, `1:05:12` |
| `formatDuration` | `1시간 5분`, `52분`(52분 30초), `1분 미만` — 분 단위 내림 |

- 값이 없으면(`null`·`undefined`·`NaN`) `EMPTY_VALUE`(`–`)를 돌려준다.
- 기간은 시작·끝이 같은 해면 끝의 연도를 생략하고, 그 해가 올해가 아니면 시작에만 연도를 붙인다(IA에 정의가 없어 정한 규칙).
- `N시간 0분`처럼 분이 0이어도 `N시간 M분` 형식을 유지한다.

## 4. 테스트

- `calc.test.ts`, `format.test.ts`, `date.test.ts`
- T1 예시 검산: 볼륨 1,080 kg, 1RM 116.7 kg, 체지방량 13.9 kg
- 시간대 고정: `vitest.config.ts`의 `test.env.TZ = 'Asia/Seoul'`. KST 자정 직전(UTC 14:59:59)·직후(UTC 15:00:00)에 시작한 세션이 서로 다른 날짜로 귀속되는지 확인한다. 고정이 실제로 적용됐는지도 `getTimezoneOffset() === -540`으로 확인한다.
