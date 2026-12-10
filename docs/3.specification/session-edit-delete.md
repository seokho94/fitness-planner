# 지난 세션 수정·삭제 (F-WS-12, S-12 수정 모드)

- 작업: FP-85 (상위: FP-44)
- 작성일: 2026-12-09
- 기준 문서: [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 3.4절(수정 모드·삭제 확인·세트 0개 삭제 확인), 5.3절, 6·7장, [데이터 모델](../1.architectur/mvp-design/data-model-v1.md)(T1) 7.1절, 8.2절
- 선행: [S-11·S-12 보기 모드](./history-list-session-detail.md), [세션·세트 저장소](./session-set-repository.md)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/errors.ts` | `SessionNotEditableError`: 대상이 살아 있는 `COMPLETED`가 아님 |
| `src/data/repositories/sessionRepository.ts` | `CompletedSessionDraft`, `CompletedSetDraft`, `updateCompleted()`, `remove()` |
| `src/data/dexie/sessionRepository.ts` | `updateCompleted()`·`remove()` 구현 |
| `src/data/dexie/setValidation.ts` | 세트 값 검사(`validateSet`)와 0 → `null` 정규화. `SetRepository`에서 떼어 내 두 저장소가 함께 쓴다 |
| `src/app/pages/history/sessionDraft.ts` | 수정 모드 초안: 저장된 세션 → 초안, 시각 변환, 검증, 세트 추가·삭제·되돌리기, Repository 초안 변환 |
| `src/app/pages/history/SessionEditor.tsx` | 수정 모드 본문: 시작·종료 날짜/시각, 블록별 세트 행(`SetValueInput`), `[X]`, `+ 세트 추가` |
| `src/app/pages/history/SessionDetailPage.tsx` | 헤더 `[...]`(`수정`·`세션 삭제`), 수정 모드 상태·저장·취소, 삭제 확인, 세트 0개 삭제 확인, 이동 막기 |
| `src/app/pages/history/historyTexts.ts` | `SESSION_EDIT_TEXTS` 문구 |
| `src/app/layout/PageHeader.tsx` | `leading` 슬롯(수정 모드 `취소` 자리) |

## 2. 동작

### 2.1 `SessionRepository.updateCompleted(sessionId, draft)` (T6 5.3.3절)

한 `rw` 트랜잭션에서 처리한다.

| 단계 | 구현 |
| --- | --- |
| 1. 대상 확인 | 살아 있는 `COMPLETED`가 아니면 `SessionNotEditableError`. 아무것도 쓰지 않는다 |
| 시각 검사 | `startedAt <= endedAt <= now`가 아니면 `RangeError`. 화면이 먼저 막으므로 사용자 문구는 두지 않았다 |
| 2. 시각 | 바뀐 경우만 세션에 쓴다(`updatedAt` 갱신) |
| 3. 수정한 세트 | 초안 값으로 `weight`·`reps`·`durationSec`·`rpe`를 바꾼다. 값이 바뀐 세트와 추가한 세트만 `validateSet()`(유형 규칙·필수 값·범위)으로 검사하고, 위반하면 `SetValidationError` |
| 4. 추가한 세트 | `id: null`인 초안 세트. `isCompleted=true`, `completedAt=endedAt`, `setType='NORMAL'` |
| 5. 지운 세트 | `removedSetIds`의 살아 있는 세트를 같은 `deletedAt`으로 soft delete |
| 6. 순서 | 초안 순서대로 블록을 묶어 `exerciseOrder`, 블록 안 `setOrder`를 0부터 다시 매긴다. 세트가 0개인 블록은 빠진다 |
| `completedAt` 맞춤 | 시각이 바뀌었을 때만: `startedAt` 이동량만큼 옮긴 뒤 `[startedAt, endedAt]` 밖이면 경계값으로 자른다. 종료만 바뀌면 이동량이 0이라 자르기만 한다 |
| 다른 탭 | 초안에 없는 살아 있는 세트(다른 탭이 추가)는 그 블록 끝에 남기고, 초안에 있던 세트가 그사이 지워졌으면 그 수정은 건너뛴다 |
| 쓰기 범위 | 값·순서·`completedAt`이 바뀐 세트만 `updatedAt=now`로 쓴다 |
| 세트 0개 | 남는 세트가 없으면 `RangeError`. 화면은 저장 대신 세트 0개 삭제 확인을 띄운다 |

### 2.2 `remove(sessionId)`와 `restore(sessionId)` (T6 5.3.4절)

- `remove()`: 살아 있는 `COMPLETED`가 아니면 `SessionNotEditableError`. 세션과 살아 있는 세트에 같은 `deletedAt`을 쓰고 `status`는 `COMPLETED`로 둔다.
- `restore()`는 기존 구현을 그대로 쓴다. 직전 `status`가 `COMPLETED`이면 진행 중 세션 검사를 하지 않고, 세션과 같은 `deletedAt`의 세트만 되살린다(삭제 전에 수정 모드에서 따로 지운 세트는 남는다).

### 2.3 S-12 화면

| 항목 | 구현 |
| --- | --- |
| `[...]` | `수정`, `세션 삭제`. 세션을 다 읽기 전에는 비활성 |
| 수정 모드 | 경로는 그대로, 컴포넌트 상태. 헤더는 `[취소] 세션 수정 [저장]`. 요약 지표와 운동별 끝 줄은 그리지 않는다. 운동 이름은 링크가 아니고, 운동 블록 추가는 없다 |
| 시각 | 날짜(`type=date`)·시각(`type=time`) 두 칸씩. 바꾸지 않은 쪽은 원래 ISO 값(초 포함), 바꾼 쪽은 초 0 |
| 세트 행 | `SetValueInput`(S-08과 같은 compact 입력칸·입력 보조 바). `[X]`(이름 `N세트 삭제`)는 확인 없이 지우고 `세트를 삭제했어요 [실행 취소]`. 블록의 마지막 세트를 지우면 블록이 사라지고, 실행 취소로 원래 자리에 돌아온다 |
| 세트 추가 | 마지막 세트 값을 복사. 블록당 20개가 차면 비활성 + "세트는 20개까지 추가할 수 있어요" |
| 운동 레코드 없음 | 블록을 읽기 전용으로 두고 "기록 유형을 알 수 없어 고칠 수 없어요" |
| 검증 | blur한 칸과, `저장`을 누른 뒤에는 모든 칸에 인라인 오류(`aria-invalid` + 문구). 오류가 있으면 저장하지 않고 화면 순서상 첫 오류 칸(시작 → 종료 → 세트)에 포커스한다. 토스트는 없다 |
| 저장 | 변경이 없으면 DB에 쓰지 않고 보기 모드로. 성공하면 보기 모드 + "저장했어요". 실패는 `notifySaveFailure`("저장하지 못했어요" + `다시 시도`, 용량 부족은 `설정으로`)이고 수정 모드와 입력 값을 유지한다 |
| 취소·뒤로·ESC | 변경이 없으면 바로 보기 모드. 있으면 "변경 사항을 버릴까요?" → `버리기`로 보기 모드. Android 뒤로·ESC는 오버레이 스택으로 `취소`와 같게 처리한다 |
| 화면 이동 | 저장하지 않은 변경이 있으면 `useUnsavedChangesBlocker`로 막고 `DiscardChangesDialog`. 새로고침·닫기는 `beforeunload` |
| 세트 0개 저장 | "기록된 세트가 없어요" → `세션 삭제`는 초안을 저장하지 않고 `remove()` |
| 세션 삭제 | "세션을 삭제할까요?" / `{M월 d일} {루틴 이름 또는 빈 세션} 세션과 세트 {N}개가 삭제됩니다. 통계에서도 빠집니다.`(처음 포커스 `취소`). 성공하면 `/history`로 replace + `세션을 삭제했어요 [실행 취소]`. 실패하면 다이얼로그 오류 상태 |
| 실행 취소 | `restore()` → "세션을 되살렸어요". 실패하면 "세션을 되살리지 못했어요" + `다시 시도` |
| 보는 중 삭제됨 | `/history`로 replace. 수정 모드에 저장하지 않은 변경이 있었으면 "세션이 삭제되어 변경 사항을 저장하지 못했어요", 아니면 "삭제되었거나 없는 세션이에요". 저장 시 `SessionNotEditableError`도 같게 처리한다 |
| 통계 반영 | 따로 다시 계산하지 않는다. S-11·S-03·S-13이 `useLiveQuery`로 구독한다 |

## 3. 정의서와 다른 점

- 초안은 React Hook Form 대신 화면 컴포넌트의 `useState`로 둔다. 블록·세트가 중첩되고 세트 삭제 실행 취소가 초안을 직접 바꿔야 해서 순수 함수(`sessionDraft.ts`)로 다루는 편이 단순했다. 화면을 벗어나면 사라지는 점은 같다.
- `DURATION` 세트 입력은 와이어프레임의 `[분]:[초]` 두 칸 대신 S-08과 같은 `SetValueInput` 한 칸(`mm:ss`)을 쓴다. T6 3.4절 #3 "2.1절 trackingType별 입력과 같다"를 따랐다.
- Repository의 시각 순서·세트 0개 거부는 도메인 오류가 아니라 `RangeError`다. 둘 다 화면이 먼저 막는 경우라 새 오류 클래스를 만들지 않았다.
- 시각 칸이 비면 "날짜와 시각을 입력해 주세요"를 보인다. 정의서에는 문구가 없다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| T6 5.3.7절: 세트 값을 고쳐 저장하면 요약과 S-11이 다시 계산됨, `completedAt`은 그대로 | 완료 | `SessionEdit.test.tsx` `세트 중량을 고쳐 저장하면 …`, `sessionRepository.test.ts` `세트 중량을 고치면 …` |
| T6 5.3.7절: 추가한 세트는 완료 상태, `completedAt=endedAt`, `setOrder` 이어짐 | 완료 | `SessionEdit.test.tsx` `추가한 세트는 …`, `sessionRepository.test.ts` `추가한 세트는 …` |
| T6 5.3.7절: 필수 값 비움·시각 순서 위반이면 저장하지 않고 첫 오류 칸 포커스, 토스트 없음 | 완료 | `SessionEdit.test.tsx` `필수 값을 비우거나 …` |
| T6 5.3.7절: 시작을 다른 날로 옮기면 세션 날짜와 세트 `completedAt`이 함께 옮겨짐 | 완료 | `SessionEdit.test.tsx` `시작 날짜를 옮기면 …`, `sessionRepository.test.ts` `시작을 다른 날로 …`, `시각 범위를 줄이면 …`, `종료만 바꾸면 …` |
| T6 5.3.7절: 저장 실패 시 입력 유지 + `다시 시도` | 완료 | `SessionEdit.test.tsx` `저장에 실패하면 …` |
| T6 5.3.7절: 저장하지 않은 변경이 있으면 이동 전 확인 | 완료 | `SessionEdit.test.tsx` `저장하지 않은 변경이 있으면 …` |
| T6 5.3.7절: 세트를 모두 지우고 저장하면 세션 삭제 확인 → 같은 `deletedAt` → `/history` replace | 완료 | `SessionEdit.test.tsx` `세트를 지우면 실행 취소로 …` |
| T6 5.3.7절: 세션 삭제와 실행 취소(진행 중 세션이 있어도 `COMPLETED`로 복원) | 완료 | `SessionEdit.test.tsx` `세션을 삭제하면 …`, `sessionRepository.test.ts` `삭제하면 세션·세트에 …` |
| T6 5.3.7절: 삭제된 세션 주소로 진입하면 `/history` replace | 완료(기존) | `SessionDetailPage.test.tsx` `삭제된 세션 id로 들어오면 …` |
| 지난 세션 세트 중량 수정이 히스토리 볼륨과 S-03 추이에 반영됨 | 완료 | `SessionEdit.test.tsx` `세트 중량을 고쳐 저장하면 요약·S-11 볼륨·S-03 추이가 …` |
| 세션 삭제 → `/history`, 실행 취소 → 세션과 세트가 `COMPLETED`로 되살아남 | 완료 | `SessionEdit.test.tsx` `세션을 삭제하면 /history로 …` |
| 삭제된 세션에 `updateCompleted()`를 부르면 `SessionNotEditableError`, T1 8.2절 표에 추가 | 완료 | `sessionRepository.test.ts` `삭제된 세션이나 진행 중 세션은 …`, `errors.test.ts`. T1 8.2절, T6 5.3.3절·6장·7장 수정 |

## 5. 명령과 남은 일

- `pnpm lint`, `pnpm typecheck`, `pnpm test`(97파일 1461건), `pnpm build`를 직접 돌려 통과를 확인했다.
- 360px 폭에서 시작·종료 날짜/시각 두 칸 배치와 세트 행 `[X]` 열은 실제 기기에서 확인해야 한다. E2E는 추가하지 않았다.
- 지난 세션에 운동 블록을 추가하는 기능은 만들지 않았다(T6 7장 후속 검토로 남김).
