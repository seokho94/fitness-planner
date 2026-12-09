# 히스토리 캘린더와 부위별 빈도 (F-ST-02·06)

- 작업: FP-86 (상위: FP-44)
- 작성일: 2026-12-09
- 기준 문서: [히스토리·통계 명세](../2.feature/mvp-spec/history-stats.md)(T7) 5.1·5.2절, 2.2절(I-24 볼륨 `–` 규칙), [디자인 토큰](../1.architectur/design-system/design-tokens.md)(S2) 3.5절
- 선행: [S-11 목록·S-12](./history-list-session-detail.md), [S-13 통계](./stats-screen.md), [차트 컴포넌트](./chart-components.md)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/stats/calendar.ts` | 달 키(`YYYY-MM`) 해석·이동, `resolveCalendarMonth()`(이번 달 뒤·첫 세션 달 앞 자르기), `buildMonthCalendar()`(월요일 시작 칸, 그날 세션, 월 요약) |
| `src/domain/stats/muscle.ts` | `muscleSetCounts()`: 주 부위만 세트당 1, 13개 부위 전부, 세트 수 내림차순 → `MuscleGroup` 정의 순 |
| `src/data/statsService.ts` | `monthSessions(month)`: 그 달 집계 대상 세션 항목. `periodStats()`에 `muscleSets` 추가 |
| `src/state/useMonthCalendar.ts` | 그 달 세션 항목, 첫 세션 날짜, 루틴 이름 구독 |
| `src/app/pages/history/HistoryCalendar.tsx` | S-11 캘린더 보기: 달 이동, 달력, 월 요약, 그날 세션 시트 |
| `src/app/pages/history/SessionCard.tsx` | 세션 항목(목록 보기에서 옮김). 목록과 캘린더 시트가 같이 쓴다 |
| `src/app/pages/history/StatsPage.tsx` | `MuscleSetsCard`: 부위별 세트 수 카드 |
| `src/ui/charts/palette.ts`, `MuscleSetsChart.tsx` | `MUSCLE_COLORS`(`var(--muscle-*)`), 막대마다 `Cell`로 부위 색 |

## 2. 동작

### 2.1 S-11 캘린더 (T7 5.1절)

| 항목 | 구현 |
| --- | --- |
| 경로 | `/history?view=calendar&month=YYYY-MM`. `month`가 없으면 이번 달이고 URL은 그대로 둔다 |
| 달 해석 | 잘못된 값·이번 달 뒤는 이번 달, 첫 집계 대상 세션의 달보다 앞이면 그 달로 `replace`. 첫 세션을 읽기 전에는 앞쪽을 자르지 않는다 |
| 달 이동 | `[<]`·`[>]`가 `?month=`를 `replace`로 바꾼다. 이번 달이면 `[>]`, 첫 세션의 달이면 `[<]` 비활성. URL에 남으므로 새로고침해도 같은 달이다 |
| 달력 | 월요일 시작 표. 앞뒤 달 칸은 비운다. 세션 날짜(`startedAt` 로컬)로 칸에 넣는다 |
| 표시 | 세션 1개: 채운 원, 2개 이상: 숫자 배지. `aria-label="9월 28일, 운동 1회"`. 오늘은 테두리, 미래는 흐리게·누를 수 없음 |
| 누르기 | 1개면 S-12 링크, 2개 이상이면 `BottomSheet`(제목 `9월 28일 (월) 운동`)에 목록 보기와 같은 세션 항목. 세션 없는 날은 반응 없음 |
| 월 요약 | `9월  운동 3회  볼륨 6,240 kg`. 볼륨은 세션 볼륨 합이고 `WEIGHT_REPS` 집계 대상 세트가 없으면 `–`(I-24). 세션이 없으면 `이번 달에는 운동 기록이 없어요` / `9월에는 운동 기록이 없어요` |
| 빈 상태 | 완료한 세션이 하나도 없으면 목록 보기와 같은 `EmptyState` |

### 2.2 S-13 부위별 세트 수 (T7 5.2절)

| 항목 | 구현 |
| --- | --- |
| 계산 | 집계 대상 세트 1개당 운동의 `primaryMuscle`에 +1. `secondaryMuscles`는 더하지 않는다(Q-1). 횟수는 `WEIGHT_REPS`·`REPS_ONLY`의 `reps` 합, `DURATION`만 있으면 `null` |
| 기간 | `periodStats(range)`가 읽은 기간 세션·세트로 계산하므로 기간 필터와 같이 바뀐다 |
| 카드 위치 | 기간 볼륨 카드 다음(T7 4.3.1절 #4). 기간에 세션이 없어도 카드는 남는다 |
| 표시 | 세트가 있는 부위만 가로 막대. `모든 부위 보기`로 0세트 부위까지 13개를 펼친다. `표로 보기`는 `가슴 / 3세트 · 33회`, `복근 / 2세트` |
| 색 | 막대마다 `var(--muscle-<부위>)`. Y축에 부위 이름이 늘 붙는다 |
| 빈 상태 | 기간에 집계 대상 세트가 없으면 카드 안 "이 기간에는 운동 기록이 없어요". `REPS_ONLY`·`DURATION`만 있어도 정상 표시 |

## 3. 정의서와 다른 점

- 부위 막대 색: T7 7.2절·S2 8.3절은 C-2를 `--chart-1` 단일 색으로 정했지만, 이 작업의 인수 조건("부위 막대 색이 S2 부위 색 토큰과 같다")에 따라 부위 색으로 바꿨다. S2 8.3·8.4절과 T7 7.2절 색 행을 같이 고쳤다.
- 인수 조건의 "9/21·9/23·9/27 세션" 예시는 T7 5.1절 본문 예시(P 9/27, A 9/28, B 9/30)와 날짜가 다르다. 두 경우를 모두 화면 시험으로 확인했다.

## 4. 확인

| 인수 조건 | 시험 |
| --- | --- |
| T7 5.1절 예시가 캘린더에 그대로 표시된다 | `HistoryCalendar.test.tsx` "5.1절 예시", "9/21·9/23·9/27 세션", `calendar.test.ts` |
| `month` 파라미터로 월을 이동하면 새로고침해도 유지된다 | `HistoryCalendar.test.tsx` "month 파라미터로 달을 옮기면…" (같은 URL로 다시 렌더) |
| 보조 부위는 부위별 세트 수에 들어가지 않는다 | `muscle.test.ts` "보조 부위는 세트 수에 들어가지 않는다", `StatsPage.test.tsx` 부위별 첫 시험 |
| 부위 막대 색이 S2 부위 색 토큰과 같다 | `charts.test.tsx` 부위 13개 토큰 값·막대 `fill` |

명령: `pnpm lint`, `pnpm typecheck`, `pnpm test`(98파일 1473개 통과), `pnpm build`.
