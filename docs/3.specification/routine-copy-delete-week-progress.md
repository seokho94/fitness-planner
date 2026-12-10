# 루틴 복제·삭제와 주간 완료 현황 (F-RT-03·05)

- 작업: FP-83 (상위: FP-44)
- 작성일: 2026-12-09
- 기준 문서: [루틴·주간 계획·홈 명세](../2.feature/mvp-spec/routine-plan-home.md)(T5) 3.1절 #3, 5.3절 #3·#4, 6.1절 블록 ③, 7.1·7.2절
- 선행: [S-05·S-06](./routine-screens.md)(FP-62), [S-07](./weekly-plan-screen.md)(FP-63), [S-01](./home-screen.md)(FP-64)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/routineFormat.ts` | `copyRoutineName()`(` (사본)` 접미사, 50자 맞춤), `formatDayList()`(`월, 목`) |
| `src/domain/weekStatus.ts` | `judgeWeek()`: 요일 상태(완료·오늘·놓침·예정·휴식·빈 칸)와 완료 요약 수(분모·분자·세션 수) |
| `src/data/repositories/routineRepository.ts`, `src/data/dexie/routineRepository.ts` | `restore(id, deletedAt)`: 같은 `deletedAt`의 항목·배정을 함께 되살린다 |
| `src/state/useWeekCompletions.ts` | 그 주(월~일) 살아 있는 `COMPLETED` 세션의 로컬 날짜 구독(`listCompleted()`) |
| `src/app/pages/routines/RoutineMoreMenu.tsx` | 루틴 `[...]` 메뉴. S-05 카드는 편집·복제·삭제, S-06 편집 헤더는 복제·삭제 |
| `src/app/pages/routines/useRoutineDelete.tsx` | 배정 요일을 읽어 확인 다이얼로그 → `remove()` → `루틴을 삭제했어요 [실행 취소]` → `restore()` |
| `src/app/pages/routines/copyParam.ts` | `?copyFrom=` 이름과 복제 경로 |
| `src/app/pages/routines/DayStatusIcon.tsx` | 요일 상태 아이콘. 상태마다 모양이 다르다 |
| `src/app/pages/routines/RoutineListPage.tsx` | 카드 오른쪽에 `[...]`(카드 링크와 형제로 둔다) |
| `src/app/pages/routines/RoutineEditorPage.tsx` | `?copyFrom` 복제 모드, 편집 헤더 `[...]` |
| `src/app/pages/routines/WeeklyPlanPage.tsx` | 완료 요약 줄과 요일 행 상태 |
| `src/app/pages/home/HomePage.tsx` | 블록 ③ `ThisWeek`: 완료 요약과 월~일 요일 상태 줄 |

## 2. 동작

### 2.1 복제 (T5 7.1절)

| 항목 | 구현 |
| --- | --- |
| 진입 | S-05 카드 `[...]` `복제`, S-06 편집 헤더 `[...]` `복제` → `/routines/new?copyFrom=:id` |
| 폼 값 | 원본의 메모·운동·순서·목표값. 이름은 `{원본 이름} (사본)`. 항목 id는 비워 새 항목으로 저장한다 |
| 이름 길이 | 접미사 ` (사본)`은 5자다. 원본이 45자를 넘으면 앞 45자만 남기고(끝 공백은 지움) 붙인다. 50자 이름 → 45자 + 접미사 = 50자 |
| 저장 | 저장 전에는 아무것도 만들지 않는다. 저장하면 새 `id`의 루틴이 생기고 WeeklyPlan은 복사하지 않는다 |
| 원본 없음 | 원본이 없거나 삭제됐으면 정보 토스트 "복제할 루틴이 없어요" 뒤 `/routines/new`로 replace(빈 새 루틴) |
| 화면 키 | `/routines/new`와 `?copyFrom`이 다르면 폼을 새로 그린다(`key`) |

### 2.2 삭제 (T5 7.1절)

| 항목 | 구현 |
| --- | --- |
| 확인 | `ConfirmDialog(destructive)` "루틴을 삭제할까요?" / "'상체 A'와 월, 목 요일 배정이 삭제돼요. 지난 운동 기록은 남아요." / `삭제`. 배정이 없으면 "'팔 집중' 루틴이 삭제돼요. 지난 운동 기록은 남아요." |
| 처리 | `RoutineRepository.remove()`(기존): Routine·RoutineExercise·WeeklyPlan을 같은 `deletedAt`으로 soft delete. 세션은 건드리지 않는다 |
| 삭제 후 | S-06에서 지웠으면 저장하지 않은 변경이 있어도 묻지 않고 `/routines`로 replace. 토스트 `루틴을 삭제했어요 [실행 취소]` |
| 실행 취소 | `restore(id, deletedAt)`. 같은 `deletedAt`의 항목·배정을 되살린다. 그 사이 같은 요일에 살아 있는 배정이 생겼으면 그 요일은 두고, 그 사이 삭제된 운동의 항목도 되살리지 않는다(T1 2.3절). 실패하면 오류 토스트 + `다시 시도` |

### 2.3 주간 완료 현황 (T5 7.2절)

| 항목 | 구현 |
| --- | --- |
| 상태 판정 | 위에서부터: 그 날짜에 완료 세션이 있으면 `완료`(배정 무관) → 배정 없음이면 `휴식` → 오늘이면 `오늘` → 오늘 뒤면 `예정` → 이번 주 지난 날이면 `놓침`, 지난 주 이전이면 빈 칸 |
| 완료 요약 | 배정 있음: `{완료}/{배정} 완료`. 분자는 배정 요일 중 `완료`인 요일 수(휴식일 운동은 빼고). 배정 없음: `운동 N회`(N = 그 주 완료 세션 수) |
| 세션 날짜 | `startedAt` 로컬 날짜. 월요일 0시 ~ 다음 월요일 0시를 `listCompleted()`로 읽는다. 진행 중 세션은 세지 않는다 |
| S-07 | 주 헤더 아래 `이번 주  2/4 완료`(다른 주는 `이 주`). 배정 0개면 기존 안내 "요일을 눌러 루틴을 배정해 보세요". 행 오른쪽에 아이콘 + `완료`·`오늘`·`놓침`·`예정`. 오늘 행인데 상태가 `오늘`이 아니면(완료, 휴식) `오늘` 글자를 따로 보인다. 완료 세션을 읽기 전에는 상태를 그리지 않는다 |
| S-01 | 제목 `이번 주` 옆에 `2/4 완료`. 아래에 월~일 7칸(요일, 아이콘, 상태 글자). 휴식 글자는 화면 읽기용으로만 둔다. 오늘 칸은 굵게 + `aria-current="date"`. 배정 0개이고 운동 0회면 요일 줄을 숨긴다. 조회 실패는 블록 안 `EmptyState(error)` + `다시 시도` |
| 색 | 상태마다 아이콘 모양(체크·점·X·빈 원·대시)과 글자가 다르다. 색만으로 구분하지 않는다(IA 5.6절) |

## 3. 정의서와 다른 점

- 홈 요일 줄은 와이어프레임의 `v`·`*`·`x`·`o`·`-` 기호 대신 아이콘 + 글자로 그린다(T5 7.2절 "실제 화면은 기호 대신 아이콘 + 텍스트").
- 원본이 없는 `?copyFrom` 처리는 정의서에 없어 빈 새 루틴으로 바꾸기로 했다.
- 실행 취소 때 그 사이 삭제된 운동의 항목은 되살리지 않는다. 정의서에는 없지만, 되살리면 삭제된 운동을 가리키는 항목이 생긴다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| 50자 이름을 복제하면 원래 이름을 잘라 접미사를 붙인 50자 이내 이름 | 완료 | `routineFormat.test.ts` 복제 이름, `RoutineEditorPage.test.tsx` `50자 이름의 루틴을 복제하면 …` |
| 삭제 후 실행 취소하면 RoutineExercise와 WeeklyPlan이 함께 되살아남 | 완료 | `routineRepository.test.ts` `restore`, `RoutineEditorPage.test.tsx` `헤더 삭제는 배정 요일을 안내하고 …` |
| T5 예시 데이터에서 이번 주 완료 현황 `2/4` | 완료 | `weekStatus.test.ts` 예시, `HomePage.test.tsx` `예시 데이터: 2/4 완료 …`, `WeeklyPlanPage.test.tsx` `예시 데이터: 이번 주 2/4 완료 …` |
| 지난주 미완료 요일에는 `놓침` 없음 | 완료 | `weekStatus.test.ts`, `WeeklyPlanPage.test.tsx` `지난주 미완료 요일에는 놓침을 …`, `HomePage.test.tsx` `지난주 미완료 요일은 …` |
| T5 7.1절 복제 인수 조건(운동·목표값 복사, 배정 없음) | 완료 | `RoutineEditorPage.test.tsx` `헤더 복제는 ?copyFrom으로 …` |
| T5 7.2절 금요일이면 목요일 `놓침` | 완료 | `weekStatus.test.ts`, `HomePage.test.tsx`, `WeeklyPlanPage.test.tsx` |
| HOME-AC-13 이번 주 목요일 완료 표시 | 완료 | `HomePage.test.tsx` `HOME-AC-13 오늘 완료한 목요일은 완료로 보인다` |

## 5. 명령과 남은 일

- `pnpm lint`, `pnpm typecheck`, `pnpm test`(95파일 1419건), `pnpm build`를 직접 돌려 통과를 확인했다.
- `HomePage.test.tsx`의 "오늘 블록 조회 실패" 시험은 `routines.list`를 한 번만 실패시켰는데, 블록 ③도 루틴 목록을 읽어 실패가 어느 블록에 갈지 정해지지 않았다. `다시 시도` 전까지 실패시키도록 바꿨다.
- 실제 기기에서 360px 폭 홈 요일 줄(7칸 글자)과 S-07 행에 루틴 이름·상태가 함께 들어가는지 확인해야 한다. E2E는 추가하지 않았다.
