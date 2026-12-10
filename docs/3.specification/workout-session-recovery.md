# 진행 중 세션 복구·1개 제한·충돌 처리 (F-WS-11)

- 작업: FP-70 (상위: FP-40 운동 세션 기록)
- 작성일: 2026-12-09
- 기준 문서: [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 4.7절, [IA](../1.architectur/mvp-design/ia-navigation.md) 1.1·1.4·5.7절, [앱 수명주기](../1.architectur/mvp-design/app-lifecycle.md)(LC) 2.2·2.3절, [루틴·주간 계획·홈 명세](../2.feature/mvp-spec/routine-plan-home.md)(T5) 6.3.2·6.4절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/state/recoverInProgressSession.ts` | 시작 4단계 복구. `getInProgress()` → 예약 알림 `cancel()` → 지난 `restTimerEndsAt`은 `null` 저장. 화면 이동은 하지 않는다 |
| `src/state/useInProgressSession.ts` | `useInProgressSession()`(홈 배너·바용 요약 구독), `readInProgressSummary()`(1회 조회), `useHasInProgressSession()`(탭 점 배지) |
| `src/state/restTimerStore.ts` | `markHandled(endsAt)`: 복구 때 `null` 저장이 실패해도 안내 없이 대기로 보이게 한다 |
| `src/app/runtime.ts` | `recoverInProgressSession`을 부트 4단계에 등록 |
| `src/app/session/useSessionConflict.tsx` | `useSessionConflict()`(IA 5.7절 다이얼로그), `useStartSession()`(시작 → `/workout`, 충돌 다이얼로그, 그 밖의 실패 토스트) |
| `src/app/session/InProgressBanner.tsx` | 홈 블록 ① 이어하기 배너, 조회 실패 오류 상태, "정리가 필요한 세션 N개" 안내 |
| `src/app/session/ActiveSessionBar.tsx` | 탭 바 위 진행 중 세션 바. `slots.tsx`의 자리 표시를 대신한다 |
| `src/app/session/useSessionClock.ts` | 경과 시간·휴식 남은 시간(저장된 시각으로 매번 계산) |
| `src/app/session/sessionTexts.ts` | 문구 |
| `src/app/pages/home/HomePage.tsx` | S-01 최소 화면: 배너 + `빈 세션으로 시작`. `/` 라우트가 이 화면을 쓴다 |
| `src/app/layout/NavLinks.tsx` | 진행 중 세션이 있으면 홈 탭 아이콘에 점 배지 |
| `src/ui/hooks/useNow.ts` | 주기적으로 현재 시각을 다시 읽는 훅 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 부트 4단계 | 진행 중 세션이 없으면 아무것도 하지 않는다. 있으면 `cancel()`(실패해도 계속), 남은 시간이 있으면 그대로 두고(S-09 시트는 열지 않음), 지났으면 소리 없이 `null` 저장. 저장 실패는 `markHandled`로 화면만 대기. 조회 실패는 던져서 부트가 `SESSION_LOOKUP_FAILED`로 기록 |
| 2개 이상 | `startedAt`이 가장 늦은 세션을 복구 대상으로 쓰고 콘솔에 오류를 남긴다. 홈 배너 아래 "정리가 필요한 세션 N개" + 세션마다 `종료`(완료 세트 있음)/`삭제`(없음) 버튼. 둘 다 `SessionRepository.finish()`로 처리한다 |
| 홈 배너 | 루틴 이름(빈 세션은 "빈 세션"), `경과 mm:ss` 1초 갱신, `완료 N / M세트`, 휴식이 돌고 있으면 `휴식 mm:ss`, `이어하기` → `/workout`. 조회 실패면 `불러오지 못했어요` + `다시 시도` |
| 시작 버튼 | 판정 전에는 그리지 않는다. 진행 중 세션이 있거나 조회 실패면 비활성, 진행 중이면 "진행 중인 운동이 있어요"를 `aria-describedby`로 연결 |
| 충돌 다이얼로그 | `SessionAlreadyInProgressError`면 진행 중 세션을 한 번 읽고 `상체 A (32분 경과)를 …` 설명으로 연다. 못 읽으면 일반 문구. `이어하기` → `/workout`, `닫기` → 그대로. 버튼 busy는 다이얼로그 전에 푼다 |
| 진행 중 세션 바 | 탭 바가 보이는 화면(홈 제외)에서 탭 바 위에 붙는다. 루틴 이름, 경과, 휴식 남은 시간. 누르면 `/workout`. 내용 아래에 같은 높이의 빈 칸을 둬 가리지 않는다 |
| 다른 탭 변경 | 배너·바·배지 모두 `useLiveQuery`라 다른 탭의 시작·종료가 바로 반영된다 |

## 3. 정의서와 달라진 점

- 홈(S-01)은 아직 없어 이 작업에서 배너와 `빈 세션으로 시작`만 있는 최소 화면을 만들었다. 오늘 루틴·`운동 시작`·이번 주·최근 체중, 배너의 `세션 취소`는 홈 화면 작업(S10)에서 더한다. 헤더 제목도 아직 "홈"이다(T5는 오늘 날짜).
- 포그라운드 복귀 때 4.7.3절 흐름을 다시 실행하지(LC 6.2절 5번) 않았다. 복귀 화면 갱신은 `useLiveQuery`가, 휴식 타이머 재계산은 S-08의 `useRestTimer` 복귀 처리가 맡는다. 복구 함수가 먼저 `null`을 저장하면 S-08 헤더 "휴식 끝" 3초 안내가 경합으로 빠질 수 있어 등록하지 않았다.
- S-08 밖에서 휴식이 0초가 되면 배너·바의 휴식 줄은 사라지기만 한다. 소리·토스트와 `null` 저장은 S-08 진입이나 다음 부트에서 한다(rest-timer.md 남은 일과 같음).
- 홈 탭 점 배지는 바·배너가 같은 정보를 주므로 장식(`aria-hidden`)으로 두었다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| T6 4.7.6 진행 중이면 홈에서 시작 불가 | 완료 | `SessionRecovery.test.tsx` `진행 중 세션이 있으면 홈에서 …` |
| T6 4.7.6 다른 경로로 시작 시도 → 다이얼로그 → 이어하기 | 완료 | `갱신되지 않은 화면에서 시작하면 …`, `충돌 다이얼로그에서 닫기를 …` |
| T6 4.7.6 재시작 후 세션·휴식 타이머 복구(00:40, 종료 알림, `null`) | 완료 | `앱 재시작 후 세션과 휴식 타이머를 복구한다` |
| T6 4.7.6 휴식이 지났으면 조용히 정리 | 완료 | `앱 재시작 시 휴식 시간이 이미 지났으면 …` |
| T6 4.7.6 경과 시간에 꺼져 있던 시간 포함 | 완료 | `세션 경과 시간은 …` |
| T6 4.7.6 조회 실패 → 시작 막음 | 완료 | `진행 중 세션을 조회하지 못하면 …`, `조회 실패 뒤 다시 시도가 …` |
| 세트 입력 → 새로고침 → 홈 배너 → 값 유지 | 완료 | `App.test.tsx` `세트를 입력한 뒤 새로고침하면 …` |
| 탭 화면 진행 중 세션 바 → `/workout` | 완료 | `탭 화면에서 바가 보이고 …`, `홈은 배너로 대신하므로 …`, `다른 탭에서 세션을 시작·종료하면 …` |
| 진행 중인데 시작 → [닫기]/[이어하기] | 완료 | 위 충돌 테스트 2건, `restore()` 충돌 2건 |
| IN_PROGRESS 2개로 부팅 → 정리 안내 | 완료 | `App.test.tsx` `IN_PROGRESS 세션이 2개인 …`, `SessionRecovery.test.tsx` `정리가 필요한 세션을 …` |
| 복구 함수 단위 동작 | 완료 | `recoverInProgressSession.test.ts` 9건 |

## 5. 남은 일

- 홈 화면 작업(S10): 오늘 루틴·`운동 시작`(`useStartSession(routineId)` 사용), 배너 `세션 취소`와 실행 취소 토스트(`restore()` 실패는 `useSessionConflict()`로 처리).
- S-11 빈 상태 `운동 시작`은 홈 이동만 하므로 충돌 처리가 필요 없다(T6 4.7.2절).
- 알림을 눌러 열었는데 세션이 이미 끝난 경우(T6 4.7.5절 마지막 행)는 Android 구현 작업에서 확인한다. 웹은 S-08 진입 가드가 홈으로 보낸다.
