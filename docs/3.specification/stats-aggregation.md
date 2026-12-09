# 통계 집계 서비스 (기간·버킷·운동별 히스토리·볼륨·1RM)

- 작업: FP-71 (상위: FP-41 히스토리·통계)
- 작성일: 2026-12-09
- 기준 문서: [히스토리·통계 명세](../2.feature/mvp-spec/history-stats.md)(T7) 1.2·1.3절, 2장, 3.1절, 4.1.3절, [데이터 모델](../1.architectur/mvp-design/data-model-v1.md)(T1) 5장
- 화면(S-11, S-13, S-03 추이·기록 영역)은 이 작업 범위가 아니다. 화면은 아래 함수와 서비스 결과만 그린다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/stats/range.ts` | 기간 `4w`/`12w`/`1y`/`all`의 경계와 주·월 버킷(`resolveRange`), `?range=` 파싱, `startedAt` 조회 범위(`toStartedAtRange`), 버킷 귀속 |
| `src/domain/stats/volume.ts` | 세션 볼륨(`null` = `–`), 기간 볼륨 버킷, 운동별 볼륨 순위 |
| `src/domain/stats/history.ts` | S-11 세션 목록 항목과 주별 묶음 |
| `src/domain/stats/exerciseHistory.ts` | S-03 기록 목록(세션별 세트 묶음), 지표 추이·요약, 1RM 후보, `?metric=` 파싱 |
| `src/data/statsService.ts` | `StatsService`: Repository로 읽고 위 함수로 계산한다 |
| `src/data/repositories/*`, `src/data/dexie/*` | 조회 메서드 4개 추가(2장) |
| `src/test/statsFixture.ts` | T7 2.6절 공통 데이터(세션 P·A·B·C, 세트 p1~c2) |

계산식(집계 대상 판정, 세트 볼륨, Epley 1RM)은 `src/domain/calc.ts`(T9)를 그대로 쓴다.

## 2. Repository 조회 메서드

| 메서드 | 인덱스 | 쓰임 |
| --- | --- | --- |
| `SessionRepository.listCompleted({ from, to })` (기존) | `startedAt` 범위 | 기간 통계, 주별 목록 |
| `SessionRepository.getFirstCompletedStartedAt()` | `startedAt` 오름차순 | `all` 기간의 시작 |
| `SessionRepository.listByIds(ids)` | 기본 키 | 운동별 히스토리의 세션 |
| `SetRepository.listBySessions(ids)` | `sessionId` `anyOf` | 세션들의 살아 있는 세트 |
| `SetRepository.listCompletedByExercise(exerciseId)` | `[exerciseId+completedAt]` 역순 | 운동별 히스토리 |

## 3. 핵심 동작

| 항목 | 구현 |
| --- | --- |
| 기간 경계 | 로컬 시간대에서 date-fns `startOfWeek`(월요일)·`startOfMonth`·`addWeeks`·`addMonths`. `1y`는 이번 달 1일 − 11개월 ~ 다음 달 1일(2026-10-02 기준 2025-11-01 ~ 2026-10-31, 월 12개) |
| `all` | 첫 집계 대상 세션의 주부터 이번 주까지 12주 이하면 주 버킷, 넘으면 첫 세션의 달부터 월 버킷. 세션이 없으면 이번 주 하나 |
| 세션 귀속 | `startedAt` 하나로만 버킷에 넣는다. 자정을 넘긴 세션은 시작한 날, UTC 일요일이라도 로컬 월요일이면 다음 주 |
| 세션 볼륨 | `WEIGHT_REPS` 집계 대상 세트가 없으면 `null`(`–`), 0kg 세트만 있으면 0. 주 머리글은 주 안 세션 볼륨 합, 모두 `null`일 때만 `null`(I-24) |
| 차트 버킷 | 세션이나 중량 세트가 없어도 0. `hasWeightReps`로 "중량 운동이 없어요" 빈 상태를 가른다 |
| 운동별 볼륨 | `WEIGHT_REPS`만, 0 제외, 내림차순, 동률은 이름 오름차순 |
| 운동별 히스토리 | 집계 대상 세션의 살아 있는 완료 세트를 `setOrder` 순으로 묶는다. `WARMUP`은 `countable=false`로 남겨 `집계 제외` 표시에 쓴다. 삭제된 세트·진행 중 세션은 빠진다 |
| 지표 | `e1rm`(세션 1RM, 동률이면 `setOrder`가 작은 세트가 근거), `volume`, `maxReps`·`totalReps`(`REPS_ONLY`), `maxDuration`·`totalDuration`(`DURATION`). 값이 없으면 점을 찍지 않는다 |

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| 2.6절 공통 데이터로 볼륨·1RM·기간 경계 검산 | 완료 | `src/domain/stats/stats.test.ts`, `range.test.ts`, `src/data/statsService.test.ts` |
| `1y`: 2026-10-02 기준 2025-11-01 ~ 2026-10-31 월 버킷 12개 | 완료 | `range.test.ts` `1y: …`, `statsService.test.ts` `periodStats(1y) …` |
| WARMUP·삭제된 세트 제외 | 완료 | `stats.test.ts` `WARMUP(a1)과 삭제된 세트(a5)는 …`, `운동별 히스토리` |
| 0kg만 있으면 0, WEIGHT_REPS 없으면 `null` | 완료 | `stats.test.ts` `0kg 세트만 있으면 …`, `주 볼륨은 …(I-24)` |

## 5. 남은 일

- S-11 목록의 "30개 이상 + 마지막 주 끝까지" 페이지 읽기(T7 4.1.3절 2번)는 화면 작업에서 `listCompleted()` 범위를 늘려 가며 구현한다.
- 부위별 빈도(F-ST-06)는 기존 `muscleFrequency()`에 `periodStats().sessions`·`sets`를 넘기면 된다. 이 작업에서는 묶지 않았다.
