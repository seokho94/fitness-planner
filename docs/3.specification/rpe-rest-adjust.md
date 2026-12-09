# RPE 기록과 휴식 타이머 조절 (F-WS-04·07)

- 작업: FP-84 (상위: FP-44 S 기능 구현)
- 작성일: 2026-12-09
- 기준 문서: [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 3.2절 #4, 4.4.2절, 5.1·5.2절, IA 3.1절(`NumberStepper` RPE 설정)
- 앞 작업: [S-08 세트 기록](workout-session-screen.md)(FP-66), [S-09 휴식 타이머](rest-timer.md)(FP-68). RPE 저장 범위 검사(`SetRepository.update()`)와 `SessionRepository.setRestTimer()`는 앞 작업에 있었다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/workout/SetRow.tsx` | 세트 메뉴 `RPE 입력`/`RPE 닫기`, 행 아래 RPE 스테퍼 줄, 값이 있으면 행에 `RPE 8.5` |
| `src/app/pages/workout/useRestTimer.ts` | `adjust(1 \| -1)`: `restTimerEndsAt` ±15초 저장, 상한 3600초, 0 이하면 소리 없이 종료 |
| `src/app/pages/workout/RestTimerSheet.tsx` | 실행 중 footer `[-15초] [건너뛰기] [+15초]` |
| `src/app/pages/workout/workoutTexts.ts` | `RPE 입력`, `RPE 닫기`, `-15초`, `+15초` |
| `src/domain/restTimer.ts` | `REST_ADJUST_SEC = 15` |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| RPE 줄 열기 | 세트 번호 메뉴에서 `RPE 입력`. 기본은 접혀 있고, 열면 RPE 입력칸으로 포커스. 다시 메뉴에서 `RPE 닫기`로 접는다. 열림 상태는 화면 상태라 새로고침하면 접힌다 |
| RPE 입력 | `NumberStepper`(`NUMBER_STEPPER_PRESETS.rpe`: step 0.5, 6~10, 소수 1자리), `allowEmpty`. 직접 입력은 6~10으로 자르고 0.5 단위로 반올림해 즉시 저장(`11` → 10, `3` → 6, `8.3` → 8.5). 빈 칸은 `rpe=null` |
| 완료 여부 | 미완료·완료 세트 모두 입력할 수 있고 완료 상태·`completedAt`은 바뀌지 않는다. 완료 세트도 RPE는 비울 수 있다 |
| RPE 표시 | 줄이 접혀 있고 값이 있으면 행 아래에 `RPE 8.5`(`formatRpe`). 지난 열에는 보이지 않는다 |
| 저장 실패 | 다른 세트 값과 같다. 행에 `! 저장 안 됨` + `재시도`, 범위 위반(`SetValidationError`)이면 DB 값으로 되돌린다 |
| `+15초` | 저장된 `restTimerEndsAt + 15초`를 저장. 남은 시간이 3600초를 넘으면 `now + 3600초`로 자른다 |
| `-15초` | `restTimerEndsAt − 15초`를 저장. 그 시각이 지금 이전이거나 같으면 4.4.2절의 소리 없는 정리와 같이 처리한다: 시트를 닫고 헤더 `휴식 끝` 3초, `restTimerEndsAt=null` 저장, 진동·알림음 없음 |
| 연속 누르기 | 저장이 화면에 반영되기 전에 다시 누르면 방금 저장한 값에서 이어 계산한다(두 번 누르면 30초) |
| 조절 저장 실패 | 저장 실패 토스트 + `재시도`(같은 값을 다시 저장). 화면은 DB 값을 따르므로 남은 시간은 바뀌지 않는다 |
| 진행 링 | 비율의 분모가 `종료 예정 시각 − 마지막 완료 시각`이라 `+15초`면 전체 길이도 함께 늘어난다 |

## 3. 정의서와 달라진 점

- T6 5.1절은 "`[...]`(행을 길게 누르기)"로 RPE 줄을 연다. 길게 누르기는 넣지 않고 기존 세트 번호 메뉴에 `RPE 입력` 항목을 더했다.
- 남은 시간이 1초 미만으로 남도록 `-15초`를 누르면(예: 화면 `00:16`, 실제 15.3초) 종료 처리하지 않고 곧 0초가 되어 일반 종료(소리·진동)로 끝난다. 화면에 보이는 남은 시간이 0보다 크기 때문이다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| RPE 8.5를 고르면 저장되고, 새로고침해도 유지된다 | 완료 | `WorkoutSessionPage.test.tsx` `완료한 세트에 RPE 8.5를 입력하면 …` |
| RPE 범위 밖 값은 저장되지 않는다 | 완료 | `WorkoutSessionPage.test.tsx` `범위·단위 밖 값 %s는 …` 3건(화면은 `11`·`3`·`8.3`을 10·6·8.5로 맞춤), `setRepository.test.ts` `RPE는 6~10 사이 0.5 단위만 …`(저장소는 5.5·10.5·8.3 거부) |
| `+15초` → 남은 시간 15초 증가, `restTimerEndsAt` 15초 늦춰짐 | 완료 | `RestTimer.test.tsx` `남은 01:00에서 +15초를 누르면 …` |
| 남은 10초에서 `-15초` → 종료 처리(T6 5.2절) | 완료 | `RestTimer.test.tsx` `남은 10초에서 -15초를 누르면 …` |
| (추가) RPE 줄 기본 접힘, 미완료 세트 완료 안 됨, 스테퍼 +0.5, 비우면 `null` | 완료 | `F-WS-04 RPE 기록 (T6 5.1절)` 나머지 4건 |
| (추가) 연속 `+15초`, 상한 3600초 | 완료 | `RestTimer.test.tsx` 2건 |

## 5. 남은 일

- S-12 세션 상세 수정 모드의 RPE 편집은 이 작업 범위 밖이다(보기 모드 표시는 이미 있음).
- Android 백그라운드 알림 예약 갱신(T6 5.2절, AN-1·AN-3)은 Capacitor 구현 작업에서 확인한다. 조절은 포그라운드에서만 되므로 백그라운드로 갈 때 최신 종료 예정 시각으로 예약하는 지금 흐름을 그대로 쓴다.
