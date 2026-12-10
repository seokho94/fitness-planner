# S-09 휴식 타이머 (F-WS-06)

- 작업: FP-68 (상위: FP-40 운동 세션 기록)
- 작성일: 2026-12-09
- 기준 문서: [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 3.1절 #2, 3.2절, 4.4절, [앱 수명주기](../1.architectur/mvp-design/app-lifecycle.md)(LC) 6장, [Platform 인터페이스](../1.architectur/mvp-design/platform-interface.md) 3.9·4.4절
- 앞 작업: [S-08 세션 시작·세트 기록·운동 추가](workout-session-screen.md)(FP-66). 세트 완료 때 `restTimerEndsAt` 저장과 범위 밖 휴식 시간 대체(`SetRepository.complete()`)는 그 작업에 있었다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/restTimer.ts` | 남은 초 계산(`restRemainingSec`, 상한 3600), 갱신 간격 250ms, 종료 화면 5초·"휴식 끝" 3초 |
| `src/state/restTimerStore.ts` | Zustand 표시 상태: 시트 열림, 종료 화면 시각, 헤더 "휴식 끝" 시각, 종료 처리한 `restTimerEndsAt` |
| `src/app/pages/workout/useRestTimer.ts` | 남은 시간 갱신, 0초 처리(진동·알림음 + `null` 저장), 백그라운드·복귀 처리, 건너뛰기 |
| `src/app/pages/workout/RestTimerSheet.tsx` | S-09 시트(남은 시간, 진행 링, 다음 세트, 건너뛰기 / 종료 안내, 다음 세트로)와 S-08 헤더 휴식 표시(`RestIndicator`) |
| `src/app/pages/workout/WorkoutSessionPage.tsx` | 완료 성공 뒤 시트 열기, 루틴 항목 `restSec` 전달, 다음 미완료 세트 계산, `다음 세트로` 포커스 이동 |
| `src/state/useWorkoutSession.ts` | `ExerciseBlock.restSec`(루틴 항목의 휴식 시간, 빈 세션이면 `null`) |
| `src/ui/components/common/BottomSheet.tsx` | `onCloseAutoFocus` prop. 닫힌 뒤 연 요소 대신 다른 곳으로 포커스를 보낼 때 쓴다 |
| `src/app/testUtils.tsx` | `renderAt`이 가짜 Platform `appState`에 묶인 포그라운드 복귀 처리(`lifecycle`)를 내려 준다 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 시작 | 세트 완료(`complete(setId, values, block.restSec)`)가 성공하면 시트를 연다. 휴식 시간은 루틴 항목 `restSec`, 10~600초 밖이거나 없으면 `Settings.defaultRestSec`(저장소에서 판단) |
| 남은 시간 | `max(0, ceil((restTimerEndsAt - now) / 1000))`, 상한 3600. 250ms마다 `Date.now()`로 다시 구한다(빼기 카운트다운 없음). 시트·헤더 모두 `mm:ss`, `aria-live="off"` |
| 다시 시작 | 다른 세트를 완료하면 DB 값이 바뀌어 새 값 기준으로 01:30부터 다시 보인다 |
| 시트 닫기 | 시트만 닫고 타이머는 그대로. 시트가 닫혀 있으면 S-08 헤더 아래에 `휴식 01:12` 버튼, 누르면 시트를 다시 연다 |
| 새로고침 | 시트 열림 상태는 메모리에만 있어 닫힌 채 시작하고, 헤더 휴식 표시는 DB의 종료 예정 시각으로 다시 계산한다 |
| 다음 세트 | 화면 순서상 첫 미완료 세트 `다음: 바벨 벤치프레스 2세트`, 없으면 `남은 세트가 없어요` |
| 진행 링 | 비율 = 남은 초 ÷ (종료 예정 시각 − 마지막 세트 완료 시각). 움직임 줄이기면 링을 그리지 않고 숫자만 |
| 0초 (화면에 있음) | 처음 한 번만 `RestTimerNotifier.alertInApp()`(진동 500ms + 알림음)과 `restTimerEndsAt=null` 저장. 시트가 열려 있으면 `00:00` + `휴식이 끝났어요`(`aria-live="assertive"`) + `다음 세트로`, 5초 뒤 저절로 닫힌다. 닫혀 있으면 시트를 열지 않고 헤더에 `휴식 끝`을 3초 |
| 다음 세트로 | 시트를 닫고 다음 미완료 세트 행으로 스크롤, 그 행의 첫 입력칸에 포커스 |
| 건너뛰기 | 저장을 기다리지 않고 대기로 보이며 시트를 닫고 `restTimerEndsAt=null` 저장, `cancel()`. 소리 없음. 저장에 실패하면 다시 실행 중으로 보이고 저장 실패 토스트(재시도) |
| 백그라운드 | `appState.onBackground`에서 소리 처리를 멈추고, 돌고 있으면 `RestTimerNotifier.schedule()`(웹은 아무 일도 없음) |
| 복귀 | `useForegroundTask`(LC 6.2절 3·4번)로 `cancel()` 후 남은 시간을 다시 구하고, 지났으면 소리 없이 `null` 저장 + 헤더 `휴식 끝` 3초 |
| 진입 때 이미 지남 | 화면에서 0초보다 큰 값을 본 적 없는 종료 예정 시각이 0초면 소리 없이 정리한다(앱 재시작·다른 화면에 있다가 돌아옴) |
| `null` 저장 실패 | 종료 처리한 값을 Zustand에 두어 화면은 대기로 보이고, 다음 진입·복귀 때 다시 정리한다(T6 4.4.6절) |

## 3. 정의서와 달라진 점

- 종료 화면 자동 닫기는 "아무 동작이 없으면 5초"가 아니라 종료 화면을 띄운 뒤 5초다. 시트 안 조작으로 다시 세지 않는다.
- 다른 화면에 있을 때 0초가 되면 소리·진동 + 토스트(T6 4.4.3절)와 `ActiveSessionBar` 남은 시간은 아직 없다. 지금은 S-08로 돌아왔을 때 소리 없이 정리한다.

## 4. 인수 조건

모두 `src/app/pages/workout/RestTimer.test.tsx`. `Date`만 가짜로 두고 옮긴 뒤 250ms 갱신을 기다린다(IndexedDB와 RTL 대기는 진짜 타이머를 쓴다).

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| 세트를 완료하면 시트가 열리고 01:30부터 줄어든다 (T6 4.4.7 #1) | 완료 | `세트를 완료하면 restTimerEndsAt이 +90초로 …` |
| 다른 세트 완료 시 다시 시작 (T6 4.4.7 #2) | 완료 | `다른 세트를 완료하면 …` |
| 닫았다 다시 열어도 종료 예정 시각 기준 | 완료 | `시트를 닫아도 타이머는 돌고 …` |
| 새로고침해도 종료 예정 시각 기준 | 완료 | `새로고침해도 남은 시간이 …` |
| 0초 → `haptics.vibrate`·`sound.playAlert` 한 번, 안내, `null` 저장 (T6 4.4.7 #3) | 완료 | `화면에 있을 때 0초가 되면 …` |
| 시트가 닫혀 있을 때 0초 → 헤더 "휴식 끝" 3초 | 완료 | `시트가 닫혀 있을 때 0초가 되면 …` |
| 다음 세트로 → 다음 미완료 세트로 포커스 | 완료 | `종료 화면에서 다음 세트로를 누르면 …` |
| 건너뛰기 → `restTimerEndsAt=null` | 완료 | `건너뛰기를 누르면 …` |
| 백그라운드에서 끝남 → 복귀 때 소리 없이 정리 (T6 4.4.4 웹) | 완료 | `백그라운드에 있는 동안 끝났으면 …` (예약·취소 호출도 확인) |
| 복귀 때 남은 시간 재계산 | 완료 | `복귀했을 때 아직 남아 있으면 …` |
| 진입 때 이미 지난 타이머 소리 없이 정리 | 완료 | `화면에 들어왔을 때 이미 지난 타이머는 …` |
| 루틴 항목 휴식 시간 / 범위 밖이면 `defaultRestSec` (T6 4.4.5) | 완료 | `휴식 시간 (T6 4.4.5절)` 2건 |
| Android 백그라운드 알림·권한 거부 (T6 4.4.7 #4~#6) | 해당 없음 | 웹 단계. Capacitor 구현 작업에서 확인 |

## 5. 남은 일

- ±15초 조절(F-WS-07)은 FP-84에서 시트 #4 줄에 넣었다([RPE 기록과 휴식 타이머 조절](rpe-rest-adjust.md)).
- 다른 화면에서의 종료 알림 토스트와 `ActiveSessionBar` 남은 시간(T6 4.4.3절, IA 1.4절).
- 세션 종료·취소 때 `cancel()` 호출(AN-3)은 종료 흐름(F-WS-10) 작업에서 연결한다.
- 알림 권한 1회 요청(AN-8, PI 5장)은 Android 구현과 함께 만든다.

## 6. 기존 테스트에 준 영향

- 세트를 완료하면 시트가 열려 뒤 화면이 `aria-hidden`이 된다. `WorkoutSessionPage.test.tsx`의 완료 체크는 숨은 요소도 찾고, 종료 버튼은 글자로 찾는다(숨으면 접근성 이름이 빈다).
- 표시 상태(Zustand)가 테스트 사이에 남지 않도록 화면을 먼저 내린 뒤 지운다. 순서가 바뀌면 진짜 시계로 돌아간 화면이 타이머를 종료로 처리해 다음 테스트에 남는다.
- 휴식 종료 예정 시각을 확인하는 테스트는 화면도 같은 시각을 보도록 `Date`를 고정한다. 저장소 시계와 화면 시계가 다르면 화면이 지난 값으로 보고 바로 정리한다.

## UI 개선 (FP-101)

ui-redesign.md 5.1절 S-09 항목을 반영했다. 타이머 상태·저장 로직은 그대로다.

- 링을 공용 `ProgressRing`(160px, 선 10px)으로 바꿨다. 남은 시간은 `text-num-display`다.
- 시트 안 여백을 줄여 높이를 낮췄다.
- 버튼 줄은 `-15초`(secondary) / `건너뛰기`(primary, 가운데 더 넓게) / `+15초`(secondary)다.
- 모션: 링 진행선 전환은 움직임 줄이기에서 꺼진다(`ProgressRing.test.tsx`에서 확인). 움직임 줄이기에서는 시트가 링을 아예 그리지 않는 기존 동작도 유지한다.

개선 후 캡처는 `docs/5.improvements/ui-audit/after/S-09_*.png`다.
