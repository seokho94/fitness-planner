# S-08 운동 세션: 세션 시작·세트 기록·운동 추가 (F-WS-01·02·03)

- 작업: FP-66 (상위: FP-40 운동 세션 기록)
- 작성일: 2026-12-09
- 기준 문서: [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 2장, 3.1절, 4.1~4.3절, [IA](../1.architectur/mvp-design/ia-navigation.md) 2.4·5.4·5.5절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/workout/WorkoutSessionPage.tsx` | S-08. 진입 가드, 헤더(제목·경과 시간·종료 자리), 빈 상태, 운동 블록 목록, 운동 추가(선택 모드 S-02), 블록·세트 삭제와 실행 취소, 저장 안 된 행 집계 |
| `src/app/pages/workout/ExerciseBlockCard.tsx` | 운동 블록: `N. 운동 이름` + `[...]`(운동 삭제), 열 머리줄, 세트 행, `+ 세트 추가`(20개 상한) |
| `src/app/pages/workout/SetRow.tsx` | 세트 행: 번호 메뉴(세트 삭제), 입력칸, 완료 체크, 인라인 오류, `! 저장 안 됨` + `재시도` |
| `src/app/pages/workout/SetValueInput.tsx` | compact 입력칸(중량·횟수·시간)과 포커스 중 화면 아래 입력 보조 바(`-`/`+`/`다음`) |
| `src/app/pages/workout/setValues.ts` | 0 → 빈 칸 정규화, 완료 가능 범위, placeholder 값, 완료 시 채우기·빈 칸 찾기 |
| `src/app/pages/workout/workoutTexts.ts` | 화면 문구, 블록·세트 상한 |
| `src/state/useWorkoutSession.ts` | 진행 중 세션 + 세트 + 운동 + 루틴 이름(`useWorkoutSession`), 블록별 이전 기록(`usePreviousRecord`) 구독 |
| `src/state/repositoriesContext.ts`, `src/app/runtime.ts`, `src/app/testUtils.tsx` | `AppRepositories`에 `sessions`, `sets` 추가 |
| `src/app/pages/PlaceholderPage.tsx` | `PickerHostPage` 제거. `ExercisePickerContext.onPick`이 `Promise<boolean>`을 돌려줄 수 있다 |
| `src/app/pages/exercises/ExerciseLibraryPage.tsx` | 선택 모드는 `onPick`이 `false`로 끝나면(저장 실패) 닫지 않는다 |
| `src/app/pages/routines/ItemMenu.tsx` | `trigger` prop(메뉴 버튼 안 내용) 추가. 세트 번호 버튼에 쓴다 |
| `src/app/routes.tsx` | `/workout`을 S-08 페이지로 바꿨다 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 진입 가드 | 진행 중 세션이 없으면 `/`로 replace 이동 + 정보 토스트 "진행 중인 세션이 없어요" |
| 헤더 | 제목은 루틴 이름(삭제된 루틴 포함), 빈 세션이면 "빈 세션". 경과 시간 `mm:ss`(60분 이상 `h:mm:ss`) 1초 갱신, `aria-live="off"`. `<`는 라우트 `alwaysParent`로 세션을 둔 채 홈으로 |
| 종료 버튼 | 자리만 둔다. 저장 안 된 행이 있으면 비활성 + "저장되지 않은 세트가 있어요. 재시도해 주세요" |
| 입력칸 | 유형별 칸(T6 2.1절). 중량 step 2.5·0~1000·소수 2자리, 횟수 step 1·0~1000, 시간은 `mm:ss` 한 칸(직접 입력 `90`, `1:30`, `0:90` 모두 90초)·step 15초. 높이·너비 44px 이상 |
| 입력 보조 바 | 입력칸에 포커스가 있으면 화면 아래에 `[-] 칸 이름 [+] [다음]`. 버튼은 포커스를 빼앗지 않고, `-`/`+`는 누르는 즉시 저장, `다음`은 다음 세트 입력칸으로 |
| 즉시 저장 | `-`/`+`는 바로, 직접 입력은 blur·Enter에서 `SetRepository.update`. 횟수·시간 0은 화면에서 바로 빈 칸으로 바꿔 `null`로 저장. 포커스 중 `visibilitychange`(hidden)면 입력 중 값을 저장 |
| 화면 값 | DB 값(`useLiveQuery`)을 따른다. 저장 중이거나 실패한 값만 행 상태로 들고 있고, 그 사이 `updatedAt`이 바뀌면 DB 값을 보인다 |
| placeholder | 블록마다 `getPrevious()`로 이전 세션 완료 세트를 읽어 같은 순번 값을 빈 칸의 placeholder로 보인다. 범위 밖 값은 쓰지 않는다 |
| 완료 체크 | 빈 필수 칸은 placeholder로 채우고, 그래도 비면 빨간 테두리 + `aria-invalid` + 행 아래 문구 + 첫 빈 칸으로 포커스(토스트 없음). 통과하면 `complete()` 한 번으로 세트 완료와 `restTimerEndsAt` 저장 |
| 완료 해제 | `uncomplete()`. 휴식 타이머는 그대로 |
| 완료 세트 값 비우기 | 저장하지 않고 DB 값을 그대로 두며 "완료한 세트는 값을 비울 수 없어요" |
| 행 상태 | 완료 행은 배경색 + 체크 아이콘, `role="checkbox"` `aria-checked` |
| 세트 추가 | `addSet()`(마지막 세트 값 복사). 20개면 비활성 + "세트는 20개까지 추가할 수 있어요" |
| 세트 삭제 | 세트 번호 버튼 메뉴 → `세트 삭제`. 확인 없이 `remove()` + `실행 취소` 토스트(`restore()`) |
| 운동 추가 | 빈 상태 버튼·목록 끝 `+ 운동 추가` → `/workout/exercises`. 세션에 있는 운동은 비활성 `추가됨`. `addExercises()` 후 첫 추가 블록으로 스크롤, 건너뛴 운동은 이름을 정보 토스트로. 30개면 비활성 + "운동은 30개까지 추가할 수 있어요" |
| 운동 추가 실패 | 선택 화면에 머물고 선택 유지, "운동을 추가하지 못했어요" + `다시 시도`(성공하면 선택 화면을 닫는다) |
| 운동 삭제 | 블록 `[...]` → `운동 삭제`. `removeExercise()` + `실행 취소` 토스트(`restoreExercise()`) |
| 저장 실패(IA 5.5절) | 입력 값 유지, 행 아래 `role="alert"` "저장 안 됨" + `재시도`(그 행의 마지막 저장을 다시 실행), 오류 토스트. 용량 부족이면 전용 문구 + `설정으로`. 도메인 오류(세션이 끝남 등)는 다시 시도해도 같아 토스트만 띄우고 DB 값으로 되돌린다 |

## 3. 인수 조건

| 조건 | 상태 | 테스트 (`WorkoutSessionPage.test.tsx`) |
| --- | --- | --- |
| T6 4.1.5 목표값 미리 채우기 | 완료 | `오늘 루틴으로 시작한 세션은 …` (세션은 `start()`로 만든다) |
| T6 4.1.5 목표 중량 없음 → placeholder | 완료 | `목표 중량이 없는 운동은 …` |
| T6 4.2.5 빈 세션 시작 | 완료 | `빈 세션은 "빈 세션" 제목과 …` |
| T6 4.2.5 운동 두 개 추가 | 완료 | `빈 세션에서 운동 2개를 추가하면 …` |
| T6 4.2.5 이미 있는 운동 비활성 | 완료 | `이미 세션에 있는 운동은 …` |
| T6 4.3.5 유형별 완료·즉시 저장·`restTimerEndsAt` +90초 | 완료 | `$name 세트를 완료하면 …` (3개 유형) |
| T6 4.3.5 필수 값 없이 완료 | 완료 | `필수 값 없이 완료하면 …` |
| T6 4.3.5 placeholder로 채워 완료 | 완료 | `빈 칸은 이전 기록 값으로 …` |
| T6 4.3.5 강제 종료 후에도 남음 / 새로고침 후 중량 유지 | 완료 | `중량을 입력하고 새로고침해도 …` (같은 DB로 다시 그림) |
| T6 4.3.5 저장 실패 → 행 표시·종료 막힘·재시도 | 완료 | `세트 저장에 실패하면 …`, `값 변경 저장에 실패해도 …` |
| T6 4.3.5 세트 추가 시 값 복사 | 완료 | `세트를 추가하면 …` |
| 횟수 0 → 빈 칸, 완료 불가 | 완료 | `횟수 칸에 0을 입력하면 …` |
| 진행 중 세션 없이 `/workout` → `/` + 토스트 | 완료 | `진행 중 세션 없이 …` |
| 360px에서 입력칸 44px 이상 | 완료 | `세트 표의 입력칸과 완료 체크가 …` (jsdom은 레이아웃을 재지 않아 클래스와 열 정의로 확인) |

## 4. 남은 일

- 홈(S-01)의 `운동 시작`·`빈 세션으로 시작` 버튼, 시작 실패 토스트, 운동 없는 루틴의 비활성 사유, `SessionAlreadyInProgressError` 다이얼로그(IA 5.7절)는 홈 화면 작업에서 만든다. 지금은 앱 안에서 세션을 시작하는 버튼이 없다.
- 지난 열·이전 기록 머리줄과 지난 열 눌러 복사(F-WS-08)는 FP-67에서 연결했다([이전 기록 표시](workout-previous-record.md)). 휴식 표시·S-09 시트(F-WS-06), 종료·세션 취소(`[...]`, F-WS-10)는 각 작업에서 연결한다.
- 세트 행을 왼쪽으로 밀어 삭제하는 제스처는 넣지 않았다. 세트 번호 버튼 메뉴로 지운다.
- 시간 칸은 T6 2.1절의 `[분]:[초]` 두 칸이 아니라 IA 3.1.1절 `DurationInput`과 같은 `mm:ss` 한 칸이다. 두 칸으로 나눌지는 정해야 한다.
- Android `appStateChange` 때 입력 중 값 저장은 웹뷰의 `visibilitychange`에 기대고 있다. 실기기에서 확인이 필요하다.

## UI 개선 (FP-101)

ui-redesign.md 5.1절 S-08 항목을 반영했다. session 상태와 repository는 바꾸지 않았다.

- 세트 열 폭을 `2.25rem / 지난 기록 최소 3.5rem / 입력 최소 3rem / 완료 3rem`으로 조정했다. 지난 기록은 `60×8` 형식이다.
- 입력칸은 `surface-2` 면, 높이 48px, 숫자 `text-num-lg`다. 완료 체크는 48px 원형이고 완료하면 `success` 채움 + 체크 아이콘이다.
- 완료 행은 `success-soft` 배경과 왼쪽 4px `success` 막대를 쓴다.
- `종료`는 `secondary` 버튼, 경과 시간은 `text-num-lg`다.
- 모션: 행 배경·체크 색 전환과 체크 아이콘 확대(0.75→1배)는 `motion-safe:`로만 걸어 움직임 줄이기에서는 바로 바뀐다.
- 보류: 하단 스테퍼 바(`다음` primary, 현재 칸 위치 한 줄)는 현재 구조에 하단 바가 없어 별도 작업으로 남긴다. 운동 블록 썸네일 자리는 S7(미디어) 작업에서 만든다.

개선 후 캡처는 `docs/5.improvements/ui-audit/after/S-08_*.png`다.
