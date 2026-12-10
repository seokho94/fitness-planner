# S-07 주간 계획 요일별 루틴 배정 (F-RT-04)

- 작업: FP-63 (상위: FP-39 루틴·주간 계획·홈)
- 작성일: 2026-12-08
- 기준 문서: [루틴·주간 계획·홈 명세](../2.feature/mvp-spec/routine-plan-home.md)(T5) 2.2절, 5장

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/routines/WeeklyPlanPage.tsx` | S-07. 주 이동 헤더, 요일 행 7개, 배정 저장·실행 취소(`useAssignment`) |
| `src/app/pages/routines/AssignSheet.tsx` | 배정 시트(BottomSheet + RadioGroup). 항목을 누르면 바로 고른다 |
| `src/app/pages/routines/weekParam.ts` | `?week=` 해석(`resolveWeek`)과 주 이동(`shiftWeek`) |
| `src/app/pages/routines/weeklyPlanTexts.ts` | 화면 문구, 요일 이름 |
| `src/state/useWeeklyPlan.ts` | 살아 있는 루틴(운동 수 포함)과 배정을 `useLiveQuery`로 함께 구독 |
| `src/data/repositories/weeklyPlanRepository.ts`, `src/data/dexie/weeklyPlanRepository.ts` | `restore(id, deletedAt)` 추가(휴식일 지정 실행 취소) |
| `src/domain/errors.ts` | `WeeklyPlanNotFoundError` |
| `src/state/repositoriesContext.ts`, `src/app/runtime.ts`, `src/app/testUtils.tsx` | `AppRepositories`에 `routines`, `weeklyPlans` 추가 |
| `src/app/routes.tsx` | `/routines/plan` 자리 표시를 S-07로 바꿨다 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 요일 순서 | `DISPLAY_DAY_ORDER`(월~일). 행은 `요일 M/d 루틴 이름`, 배정이 없으면 `휴식` + `배정 없음` |
| 오늘 강조 | 오늘 행은 굵은 글씨, `오늘` 텍스트, `aria-current="date"` |
| `?week` | 없음 → 이번 주. 월요일 아닌 날짜 → 그 주 월요일로 replace. 형식 오류 → 파라미터를 지우고 replace |
| 주 이동 | `이전 주`·`다음 주`는 push. 이번 주가 아니면 헤더에 `이번 주로` |
| 배정 | 시트에서 루틴을 누르면 `assign()` 후 시트를 닫고 "목요일에 상체 A를 배정했어요 [실행 취소]". 현재 선택을 다시 누르면 저장 없이 닫는다 |
| 키보드 | 방향키는 포커스만 옮긴다. Radix가 방향키 이동 때 부르는 `click()`은 방향키가 눌린 동안 무시하고, 누름·Space로만 고른다 |
| 휴식 지정 | `unassign()` 후 "목요일을 휴식일로 바꿨어요 [실행 취소]" |
| 실행 취소 | 변경은 이전 `routineId`로 `assign()`, 새 배정은 `unassign()`, 휴식 지정은 `restore()`. 그 사이 요일이 바뀌었으면 "이미 다른 루틴이 배정되어 되돌리지 않았어요" |
| 루틴 편집 | 시트의 `루틴 편집`은 배정된 루틴의 S-06(`/routines/:id/edit`)으로 간다. 휴식일이면 비활성 |
| 삭제된 루틴 | `RoutineNotFoundError`면 시트를 연 채 "삭제된 루틴이에요. 다른 루틴을 골라 주세요". 삭제된 루틴을 가리키는 배정은 휴식으로 보인다 |
| 저장 실패 | 시트를 연 채 오류 표시 + `notifySaveFailure`(다시 시도) |
| 빈 상태 | 루틴 0개면 "배정할 루틴이 없어요" / `루틴 만들기`. 배정 0개면 "요일을 눌러 루틴을 배정해 보세요" |

## 3. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| RT04-AC-01~08 | 완료 | `WeeklyPlanPage.test.tsx` |
| 목요일 배정 즉시 반영, 새로고침 후 유지 | 완료 | RT04-AC-01 시험(같은 DB로 다시 그림) |
| `?week=2026-09-28` → 9/28~10/4 | 완료 | `?week=2026-09-28이면 …` 시험 |
| 배정 해제 후 '배정 없음' | 완료 | RT04-AC-03 시험 |

## 4. 남은 일

- 완료 현황(F-RT-05, T5 7.2절)과 행 상태 값(완료·예정)은 S18에서 만든다.
- RT04-AC-03의 홈 휴식일 상태, RT04-AC-04의 S-05 "매주 월, 목" 표시는 S-01·S-05 화면 작업에서 확인한다.

## UI 개선 (FP-105)

- 요일 목록의 위아래 테두리와 구분선을 없애고 행을 둥근 면으로 나눴다. 오늘 행은 `accent` 면으로 강조한다. 상태 아이콘(`DayStatusIcon`)과 문구는 그대로다.
