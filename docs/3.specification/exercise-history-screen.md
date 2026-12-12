# S-03 운동별 추이·기록 영역 (F-ST-03)

- 작업: FP-74 (상위: FP-41 히스토리·통계)
- 작성일: 2026-12-09
- 기준 문서: [히스토리·통계 명세](../2.feature/mvp-spec/history-stats.md)(T7) 1.3절, 3.1·3.2절, 4.2절, 4.4.5절, 6·7장, [IA](../1.architectur/mvp-design/ia-navigation.md) 2.1·2.5절
- 운동 정보 영역(이름·부위·편집·삭제)은 기존 S-03(`ExerciseDetailPage`) 그대로이고, 이 작업은 그 아래 영역만 더했다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/state/useExerciseStats.ts` | `StatsService.exerciseStats()`로 기록 목록을 읽고 세션의 루틴 이름(삭제된 루틴 포함)을 붙인다. `useLiveQuery` 구독, `retry` |
| `src/app/pages/exercises/ExerciseHistorySection.tsx` | 지표 탭, 기간 필터, 요약, 차트/표, 기록 목록 |
| `src/app/pages/exercises/exerciseHistoryView.ts` | 차트 데이터(`SessionDatum`, 버킷 합계), 표 행, 세트 행(`W`·번호·`1RM`·`집계 제외`·보조 문구), 세션 끝 줄 |
| `src/app/pages/exercises/exerciseHistoryTexts.ts` | 탭·기간 라벨, 빈 상태 문구(T7 6장) |
| `src/app/pages/exercises/ExerciseHistory.test.tsx` | RTL 화면 테스트 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| `?metric=` | `parseExerciseMetric()`. `WEIGHT_REPS` `e1rm`(기본)/`volume`, `REPS_ONLY` `maxReps`/`totalReps`, `DURATION` `maxDuration`/`totalDuration`. 탭을 누르면 `replace`. 유형과 맞지 않는 값은 기본 지표로 `replace` |
| `?range=` | `FilterChipGroup`(4주/12주/1년/전체), 기본 `12w`, 바꾸면 `replace`. 잘못된 값은 `12w`로 `replace`. 차트와 요약에만 적용 |
| 요약 | `최근 X   기간 최고 Y`, 최장 시간은 `기간 최장`, 합계 지표는 `기간 합계` |
| 차트 | 대표 지표는 `LineTrendChart`(C-3), 보조 지표는 `BarTrendChart`(C-4). C-4는 `4w`·`12w`에서 세션당 막대, `1y`·`all`에서 기간 버킷 합계 |
| 표로 보기 | 같은 데이터를 표(날짜, 지표, 추정 1RM이면 근거 세트)로 펼친다. 다시 누르면 `차트로 보기` |
| 기록 목록 | 기간과 무관하게 전체, `startedAt` 내림차순, 10개씩 `더 보기`. 머리글(날짜·루틴 이름)은 `/history/sessions/:id`(S-12) 링크 |
| 세트 행 | `WARMUP`은 `W`와 `집계 제외`, 나머지는 1부터 번호. `WEIGHT_REPS`는 세트 1RM, 대상이 아니면 `1RM –`와 "12회 초과는 1RM에서 빠져요"/"0 kg은 1RM에서 빠져요"(세션에서 처음 한 번) |
| 빈 상태 | 기록 0개(진행 중 세션만 있는 경우 포함): `EmptyState` 하나, 탭·필터·목록 숨김. 기간에 기록 없음: 카드 안 "이 기간에는 기록이 없어요" + `전체 기간 보기`(`range=all`). 1RM 대상 세트 없음: "추정 1RM을 계산할 세트가 없어요". 점 1개 안내는 `LineTrendChart`가 그린다. 실패: `EmptyState(variant='error')` + 다시 시도 |
| 삭제된 운동 | `useExercise`가 삭제된 운동도 돌려주므로 같은 영역을 그린다. 편집·삭제 메뉴는 기존대로 없다 |

## 3. 명세와 달리 정한 점

- `range=all`의 시작은 T7 3.1절의 "첫 집계 대상 세션" 대신 **이 운동의 첫 기록**으로 잡았다. S-03은 한 운동만 보므로, 다른 운동의 오래된 세션 때문에 빈 버킷이 길게 붙지 않게 했다. 기록이 없으면 영역 전체가 빈 상태라 `all`이 비는 경우는 없다.
- T7 4.2.1절 #2는 shadcn `Tabs`를 쓰라고 하지만 프로젝트에 아직 `Tabs`가 없다. `role="tablist"`/`role="tab"`(`aria-selected`) 버튼으로 세그먼트를 만들었다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 (`ExerciseHistory.test.tsx`) |
| --- | --- | --- |
| T7 4.2.5 WEIGHT_REPS 세션별 기록 | 완료 | `WEIGHT_REPS 운동의 세션별 기록 …` |
| T7 4.2.5 REPS_ONLY 횟수 추이 | 완료 | `REPS_ONLY 운동은 …` |
| T7 4.2.5 DURATION 시간 추이 / 1RM·볼륨 탭 없음 | 완료 | `DURATION 운동에는 1RM·볼륨 탭이 없고 …` |
| T7 4.2.5 유형과 맞지 않는 metric | 완료 | `유형과 맞지 않는 metric은 …` |
| T7 4.2.5 기록이 없는 운동 | 완료 | `기록이 없는 운동은 …`, `진행 중 세션에서만 …` |
| T7 4.2.5 선택 기간에 기록 없음 | 완료 | `선택 기간에 기록이 없으면 …` |
| T7 4.2.5 삭제된 사용자 정의 운동 | 완료 | `삭제된 사용자 정의 운동도 …` (S-12가 아직 자리표시라 직접 연다) |
| WEIGHT_REPS 추정 1RM 기본, 탭 전환 시 URL metric 변경 | 완료 | `WEIGHT_REPS는 추정 1RM 탭이 기본이고 …` |
| T7 4.4.5 S-03 시나리오(12회 세트, 모두 12회 초과, 점 1개) | 완료 | `S-03 추정 1RM` 묶음 |

차트 점 값은 jsdom에 레이아웃이 없어 SVG로 확인하지 못한다. 같은 값을 `표로 보기` 표와 차트 `aria-label`로 확인했다.

## 5. 남은 일

- 모바일 탭 고정 툴팁(T7 7.2절)은 아직 Recharts 기본 동작이다.
- 화면에서 Recharts를 쓰는 것은 이 작업이 처음이다. `pnpm build`에 500 kB 초과 청크 경고가 나온다(빌드는 성공). 라우트 단위 코드 분할은 따로 다룬다.
