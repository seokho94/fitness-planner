# S-01 홈(오늘) 화면과 상태 판정

- 작업: FP-64 (상위: FP-39 루틴·주간 계획·홈)
- 작성일: 2026-12-09
- 기준 문서: [루틴·주간 계획·홈 명세](../2.feature/mvp-spec/routine-plan-home.md)(T5) 6장, [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 4.7.5절, [IA](../1.architectur/mvp-design/ia-navigation.md) 5.2·5.7·5.8절
- 선행: [진행 중 세션 복구](./workout-session-recovery.md)(FP-70)의 배너·`useStartSession()` 위에 만들었다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/home/HomePage.tsx` | S-01. 헤더 `오늘 10월 1일 (목)`, ① 진행 중 세션 배너, ② 오늘 블록(B·C·C'·D), ③ 이번 주(자리), ④ 최근 체중 |
| `src/app/pages/home/homeTexts.ts` | 홈 문구, 미리보기 줄(`외 N개`) |
| `src/app/pages/home/useToday.ts` | 오늘 로컬 날짜. 로컬 자정 타이머와 앱 복귀(`useForegroundTask`) 때 다시 계산 |
| `src/state/useHomeToday.ts` | `judgeToday()`(T5 6.2절 판정, 순수 함수)와 `useHomeToday(today)`(블록 ② 구독) |
| `src/state/useLatestBodyMeasurement.ts` | 최근 체중 1건 구독 |
| `src/app/session/InProgressBanner.tsx` | 배너에 `세션 취소`(확인 다이얼로그 → `cancel()` → 실행 취소 토스트) 추가 |
| `src/data/repositories/sessionRepository.ts`, `src/data/dexie/sessionRepository.ts` | `listCompleted({ from, to })`: `startedAt` 범위의 살아 있는 `COMPLETED` 세션 |
| `src/state/repositoriesContext.ts`, `src/app/runtime.ts` | `AppRepositories`에 `bodyMeasurements` 추가 |
| `src/domain/format.ts` | `formatMonthDay()`: 요일 없는 날짜 `10월 1일` |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 상태 판정 | 상태 A는 `useInProgressSession()`, 블록 ②는 `judgeToday()`: 루틴 0개 → D, 살아 있는 배정 0개 → C', 오늘 요일 배정 → B, 아니면 C(내일~6일 뒤 가장 가까운 배정을 `다음 운동`으로). 삭제된 루틴을 가리키는 배정은 없는 것으로 본다 |
| 상태 B | `오늘의 루틴`, 이름 + `(운동 N개, M세트)`, 미리보기(운동 이름 3개 + `외 N개`). 이름을 누르면 `/routines/:id/edit`. `운동 시작`(Primary) → `useStartSession(routineId)` → `/workout` |
| B 변형 | 오늘 `COMPLETED` 세션이 있으면 `오늘 완료` + 일반 버튼 `한 번 더 운동하기`. 운동 0개면 미리보기 대신 "루틴에 운동이 없어요", `운동 시작` 비활성(사유 연결), `루틴 편집 >` |
| 상태 C·C'·D | `EmptyState` 문구 + `주간 계획 보기`(C·C') / `루틴 만들기`(D, 상태 A이면 일반 버튼) + `빈 세션으로 시작` |
| 상태 A | 배너(루틴 이름, `경과 mm:ss`, `완료 N / M세트`, `이어하기`, `세션 취소`). 시작 계열 버튼은 비활성이고 블록 ② 아래에 "진행 중인 운동이 있어요"를 한 번 보이며 두 버튼 모두 `aria-describedby`로 연결 |
| 세션 취소 | destructive 다이얼로그 "진행 중인 운동을 취소할까요?", 완료 세트가 있으면 개수를 설명에 넣는다. `세션 삭제` → `cancel()` → "세션을 삭제했어요 [실행 취소]". 되돌리기는 `restore()`, 그사이 다른 세션이 생겼으면 충돌 다이얼로그 |
| 오늘 완료 판정 | `listCompleted({ 오늘 로컬 자정, 다음 날 자정 })`가 1건 이상. 세션 날짜는 `startedAt` 로컬 날짜(T5 1.2절) |
| 최근 체중 | `getLatest()` → `72.4 kg (10월 1일)`(다른 해면 연도 붙임). 없으면 "측정 기록이 없어요". `체중 입력` → `/body/new?from=home` |
| 날짜 바뀜 | 로컬 자정에 맞춘 `setTimeout`. 일찍 깨면 남은 시간만큼 다시 기다린다. 앱 복귀 때도 다시 계산한다. 날짜가 바뀌면 헤더와 블록 ②를 다시 판정 |
| 로딩 | 블록 ②는 진행 중 세션과 오늘 판정이 **둘 다** 끝난 뒤에만 그린다(`LoadingRegion`, 200ms 뒤 스켈레톤). 그래서 시작 버튼이 활성으로 그려졌다가 비활성으로 바뀌지 않는다 |
| 오류 | 진행 중 세션 조회 실패: 배너 자리에 오류 + `다시 시도`, 시작 버튼 비활성(사유 문구 없음, T6 4.7.5절). 블록 ②·④ 조회 실패: 그 블록만 `EmptyState(error)` + `다시 시도` |

## 3. 정의서와 달라진 점

- 블록 ③ 이번 주는 제목과 `주간 계획 보기`만 있는 자리다. 완료 요약·요일 기호 줄(F-RT-05, T5 7.2절)은 이 작업 범위가 아니다. 그래서 HOME-AC-13의 "이번 주 목요일 기호가 `v`" 부분은 확인하지 않았다.
- 시작 실패 처리(충돌 다이얼로그, 오류 토스트)는 FP-70의 `useStartSession()`을 그대로 쓴다.
- 블록 ②의 접근성 이름은 상태와 관계없이 "오늘 할 운동"으로 두고, 상태 B에서만 화면에 `오늘의 루틴` 제목을 보인다.
- `SessionRepository.listCompleted()`를 새로 추가했다. 이번 주 집계·히스토리에서도 같은 함수를 쓸 수 있다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 (`src/app/pages/home/HomePage.test.tsx`) |
| --- | --- | --- |
| HOME-AC-01 상태 B 표시 | 완료 | `HOME-AC-01 상태 B: …` (Primary 클래스, 헤더 날짜 포함) |
| HOME-AC-02 루틴으로 운동 시작 → `/workout` | 완료 | `HOME-AC-02 …` (세트 18개 미완료) |
| HOME-AC-03 상태 A 표시(경과 `32:10`, 완료 8/18, 비활성 + 사유) | 완료 | `HOME-AC-03 …` |
| HOME-AC-04 이어하기 | 완료 | `HOME-AC-04 …` |
| HOME-AC-05 세션 취소·실행 취소 | 완료 | `HOME-AC-05 …` |
| HOME-AC-06 상태 C 휴식일 | 완료 | `HOME-AC-06 …` |
| HOME-AC-07 상태 C' | 완료 | `HOME-AC-07 …` |
| HOME-AC-08 상태 D → `/routines/new` | 완료 | `HOME-AC-08 …`, `상태 A + D: …` |
| HOME-AC-09 빈 세션 시작 | 완료 | `HOME-AC-09 …` |
| HOME-AC-10 진행 중 세션 1개 제한 | 완료 | `HOME-AC-10 …` |
| HOME-AC-11 날짜 바뀜 | 완료 | `HOME-AC-11 …`, `앱 복귀 때도 …` |
| HOME-AC-12 운동 0개 루틴 | 완료 | `HOME-AC-12 …` |
| HOME-AC-13 오늘 이미 완료 | 일부 | `HOME-AC-13 …`, `어제 완료한 세션은 …`. 이번 주 기호는 F-RT-05 작업 |
| 최근 체중 `72.4 kg (10월 1일)` | 완료 | `최근 체중은 '72.4 kg (10월 1일)' 형식이고 …`, `측정 기록이 없으면 …` |
| 첫 렌더 깜빡임 없음 | 완료 | `첫 렌더에서 시작 버튼이 활성으로 그려졌다가 …` (MutationObserver로 모든 변경을 검사. 판정 대기를 빼면 실패하는 것을 확인) |
| getInProgress 실패 → 오류·다시 시도 | 완료 | `진행 중 세션 조회가 실패하면 …`, `오늘 블록 조회가 실패하면 …` |

## 5. 남은 일

- 블록 ③ 완료 요약과 요일 기호 줄(F-RT-05). `listCompleted()`로 이번 주 세션을 읽으면 된다.
- `/body/new`(S-15)는 아직 자리 표시 화면이다. `from=home`으로 저장 후 홈 복귀는 체성분 입력 작업에서 처리한다.

## UI 개선 (FP-101)

ui-redesign.md 5.1절 S-01 항목을 반영했다. 동작과 저장 로직은 그대로다.

- 오늘의 루틴 카드를 `primary` 면 히어로로 바꿨다. 루틴 이름 `text-xl`, 운동 수·세트 수 `text-num-lg`, `운동 시작`은 `card` 면 버튼이다. 진행 중 세션(이어하기)이 있거나 루틴이 없으면 일반 `Card`로 낮춰 화면의 primary 면을 하나로 유지한다.
- 이번 주를 `ProgressRing`과 `text-num-xl` 완료 수로 바꿨다.
- 최근 체중 값은 `text-num-xl`이다.
- 운동 수·세트 수 요약에서 괄호를 뺐다(`운동 5개, 18세트`). 테스트를 이에 맞췄다.
- 보류: 요일 점 표현 변경과 `homeTexts.ts` 문구 정리는 이번 작업에서 하지 않았다.

개선 후 캡처는 `docs/5.improvements/ui-audit/after/S-01_*.png`다.
