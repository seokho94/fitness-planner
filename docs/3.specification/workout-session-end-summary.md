# 세션 종료·취소와 S-10 세션 요약 (F-WS-10)

- 작업: FP-69 (상위: FP-40 운동 세션 기록)
- 작성일: 2026-12-09
- 기준 문서: [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 3.3절, 4.6절, [IA](../1.architectur/mvp-design/ia-navigation.md) 2.4·5.4·5.7절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/workout/WorkoutSessionPage.tsx` | 헤더 `종료` 버튼 연결, `[...]` 메뉴 `세션 취소`, 종료·삭제·취소 확인 다이얼로그 3개, 종료 후 이동과 실행 취소 토스트 |
| `src/app/pages/workout/SessionSummaryPage.tsx` | S-10. 세션 정보, 요약 지표, 운동별 줄, `완료` |
| `src/state/useSessionSummary.ts` | S-10 데이터 구독(`getDetail` + 루틴 이름). 살아 있는 `COMPLETED`가 아니면 `unavailable` |
| `src/app/pages/workout/useRestTimer.ts` | `clear()`: 종료·취소 뒤 휴식 표시 상태를 지우고 예약 알림 취소 |
| `src/app/session/SessionConflictHost.tsx`, `conflictRegistry.ts` | `AppLayout`에 한 번 두는 IA 5.7절 다이얼로그 자리와 `handleSessionConflict(error)`. S-08이 사라진 뒤 홈에서 누른 `실행 취소`의 충돌을 처리한다 |
| `src/app/navigation/screenHandle.ts`, `useBackNavigation.ts` | `replaceToParent` 옵션. S-10의 헤더·Android 뒤로가 홈으로 replace 이동한다 |
| `src/app/pages/workout/workoutTexts.ts` | `FINISH_TEXTS`, `SUMMARY_TEXTS` |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| `종료` | 저장 실패 행이 있으면 비활성. 완료 세트 0개 → 삭제 확인(destructive) "기록된 세트가 없어요". 미완료 세트가 있음 → "완료하지 않은 세트 N개는 기록에서 빠져요." 확인. 그 밖에는 다이얼로그 없이 `finish()` |
| 종료 결과 | `finish()`가 돌려준 세션으로 판단한다. 살아 있으면 `/workout/summary/:id`로 replace, 삭제됐으면(그사이 다른 탭에서 완료를 되돌린 경우 포함) 홈으로 replace + "세션을 삭제했어요" `실행 취소` 토스트 |
| 세션 취소 | `[...]` → `세션 취소` → "이 세션의 기록이 모두 삭제돼요" / `세션 삭제` → `cancel()` → 홈 replace + `실행 취소` 토스트 |
| 실행 취소 | `restore()`. `SessionAlreadyInProgressError`면 `handleSessionConflict()`로 IA 5.7절 다이얼로그를 띄우고 되살리지 않는다. 그 밖의 실패는 토스트 공통 처리("작업을 완료하지 못했어요") |
| 휴식 알림 | 종료·취소 성공 뒤 `rest.clear()`로 표시 상태를 지우고 예약 알림을 취소한다. `restTimerEndsAt=null`은 저장소가 같은 트랜잭션에서 저장한다 |
| 실패 | 다이얼로그에서 실패하면 다이얼로그 오류 상태(`다시 시도`). 다이얼로그 없이 종료하다 실패하면 `notifySaveFailure` + `다시 시도`. 세션은 `IN_PROGRESS`로 남는다 |
| 세션 없음 이동 막기 | 종료·취소 저장 직후 `useLiveQuery`가 "세션 없음"을 먼저 내도 `leaving` ref로 홈 이동·"진행 중인 세션이 없어요" 토스트를 건너뛴다 |
| S-10 지표 | `domain/calc.ts`의 `sessionSummary()`로 계산하고 `format.ts`로 표시. 세션 시간·세트 수는 항상, 볼륨·총 횟수·총 운동 시간은 해당 유형 집계 대상 세트가 있을 때만 |
| S-10 운동별 | `getDetail`의 운동 순서(블록 순). 운동마다 같은 `sessionSummary()`를 그 운동 세트로 불러 세트 수와 유형별 대표 값. 누르면 `/exercises/:id` |
| S-10 진입 가드 | 없음·삭제됨·`IN_PROGRESS`면 `/history`로 replace. 보는 중 다른 탭에서 지워도 같은 처리 |
| S-10 뒤로·완료 | 둘 다 `/`로 replace. S-08은 이미 S-10으로 대체돼 기록 뒤로 가기로도 돌아가지 않는다 |

## 3. 정의서와 달라진 점

- T6 4.6.2절은 계산 함수를 `src/domain/stats/sessionSummary.ts`에 두고 지표를 `null`로 숨기는 초안을 적었지만, 이미 있는 `src/domain/calc.ts`의 `sessionSummary()`(유형별 세트 수로 숨김 판단)를 그대로 썼다.
- 운동별 줄은 집계 대상 세트가 1개 이상인 운동만 보인다(예: `WARMUP` 세트만 있는 운동은 빠진다).
- 세션 취소 다이얼로그 제목은 정의서에 없어 "세션을 취소할까요?"로 정했다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 (`src/app/pages/workout/SessionSummary.test.tsx`) |
| --- | --- | --- |
| T6 4.6.7 요약 지표는 T1 계산 규칙과 같다(52분, 1,080 kg, 10회, 01:45, 5세트) | 완료 | `세션 요약 지표는 T1 계산 규칙과 같다` |
| T6 4.6.7 해당 유형 세트가 없으면 줄 숨김 | 완료 | `해당 유형 세트가 없으면 지표 줄을 숨긴다` |
| T6 4.6.7 모두 완료면 확인 없이 종료 | 완료 | `모든 세트를 완료했으면 확인 없이 종료한다` |
| T6 4.6.7 완료 세트 0개면 삭제 | 완료 | `완료 세트가 없으면 세션을 삭제한다` |
| T6 4.6.7 S-10에서 뒤로 → 홈, S-08 아님 | 완료 | `S-10에서 뒤로 가면 홈으로 가고 …`, `S-10 헤더 뒤로와 완료는 홈으로 replace …` |
| 취소 후 실행 취소 → 세션·세트 `IN_PROGRESS` | 완료 | `취소하면 홈으로 replace 이동하고, 실행 취소로 …` |
| 실행 취소 충돌 → IA 5.7절 | 완료 | `그사이 새 세션을 시작했으면 …` |
| 진행 중 세션 id로 S-10 → `/history` | 완료 | `진행 중인 세션 id로 들어가면 …`, `없거나 삭제된 세션 id면 …` |
| 운동별 줄 | 완료 | `운동별 줄에 집계 대상 세트 수와 …` |

## 5. 남은 일

- 홈 배너의 `세션 취소`(T5)는 홈 화면 작업에서 같은 `cancel()` + `handleSessionConflict()`를 쓰면 된다.
- S-11 목록·S-12 상세도 같은 `sessionSummary()`를 쓴다(T6 4.6.2절).

## UI 개선 (FP-101)

ui-redesign.md 5.1절 S-10 항목을 반영했다.

- 지표를 카드 3열로 바꿨다. 볼륨은 맨 위 전체 폭 카드에 `text-num-display`, 나머지는 `text-num-lg`다. DOM 순서는 기존 지표 순서를 유지한다. `운동 수` 지표를 추가했다.
- 운동별 목록을 `Card` 안의 `ListRow`로 바꿨다.
- `완료` 버튼은 하단에 고정(sticky)한다. 섹션 간격은 24px이다.
- 보류: 지난번 같은 루틴 대비 증감(▲▼)과 PR 배지는 비교 대상 조회·판정 로직이 필요해 후속 작업으로 남긴다.

개선 후 캡처는 `docs/5.improvements/ui-audit/after/S-10_*.png`다.
