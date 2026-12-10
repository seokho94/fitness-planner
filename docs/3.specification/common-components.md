# 공통 컴포넌트·공통 UX 도구 구현

- 작업: FP-54 공통 컴포넌트 6종과 저장 실패 처리 구현
- 근거 문서: [IA·화면 이동 설계](../1.architectur/mvp-design/ia-navigation.md) 3장(공통 컴포넌트), 5.4·5.5·5.6·5.8절, [디자인 토큰](../1.architectur/design-system/design-tokens.md) 6.4절(터치 대상)·7장(모션)
- 위치: shadcn/ui 프리미티브 `src/ui/components/ui/*`, 공통 컴포넌트 `src/ui/components/common/*` (진입점 `common/index.ts`)

## 1. 파일 구성

| 구분 | 파일 | 내용 |
| --- | --- | --- |
| shadcn/ui | `ui/button.tsx` | 높이 기본 44px(`h-11`), `lg` 48px, `sm` 36px + `hit-area`, `icon` 44px, `icon-lg` 48px |
| | `ui/input.tsx`, `ui/skeleton.tsx` | 입력칸 44px·16px 글자, 스켈레톤 `aria-hidden` |
| | `ui/dialog.tsx`, `ui/alert-dialog.tsx` | Radix Dialog/AlertDialog. 닫기(X) 버튼 44px, 라벨 "닫기" |
| | `ui/drawer.tsx` | vaul Drawer(아래에서 올라옴), 위 모서리 `rounded-xl`, 하단 안전 영역 |
| | `ui/toggle-group.tsx`, `ui/sonner.tsx` | Radix ToggleGroup, sonner Toaster(`unstyled`) |
| 3.1 | `common/NumberStepper.tsx`, `common/StepperField.tsx`, `common/stepper.ts` | 숫자 스테퍼, 공통 본체, 값 계산·항목별 기본 설정 |
| 3.1.1 | `common/DurationInput.tsx`, `common/duration.ts` | 시간 입력, `mm:ss` 표시·직접 입력 해석 |
| 3.2 | `common/BottomSheet.tsx` | md 미만 Drawer, md 이상 Dialog (`ui/lib/useMediaQuery.ts`) |
| 3.3 | `common/ConfirmDialog.tsx` | AlertDialog 기반 확인 다이얼로그 |
| 3.4 | `common/EmptyState.tsx` | 빈 상태 |
| 3.5 | `common/notify.tsx`, `common/ToastCard.tsx`, `common/AppToaster.tsx` | `notify.*` 래퍼, 토스트 카드, 앱 Toaster(`App.tsx`에 배치) |
| 3.6 | `common/FilterChipGroup.tsx` | 필터 칩 |
| 5.5 | `common/saveFailure.ts` | 저장 실패 분류·알림 |
| 5.8 | `common/useDelayedFlag.ts`, `common/Loading.tsx` | 200ms 지연·300ms 최소 표시, `LoadingRegion`, `BusyButton` |

## 2. NumberStepper / DurationInput (3.1, 3.1.1절)

- props·이벤트·상태는 IA 표와 같다. 두 컴포넌트는 `StepperField`를 공유하고, 표시(`format`)와 입력 해석(`parse`)만 다르다.
- 항목별 설정은 상수를 펼쳐 쓴다: `<NumberStepper {...NUMBER_STEPPER_PRESETS.weight} label="중량" … />`, `<DurationInput {...DURATION_PRESETS.rest} label="휴식 시간" … />`.

| 상수 | step | min | max | precision | unit | snap |
| --- | --- | --- | --- | --- | --- | --- |
| `NUMBER_STEPPER_PRESETS.weight` | 2.5 | 0 | 1000 | 2 | kg | – |
| `.reps` | 1 | 0 | 1000 | 0 | 회 | – |
| `.rpe` | 0.5 | 6 | 10 | 1 | – | – |
| `.targetSets` | 1 | 1 | 20 | 0 | 세트 | – |
| `.bodyWeight` / `.bodyFatPercent` / `.skeletalMuscle` | 0.1 | 20 / 1 / 5 | 300 / 75 / 100 | 1 | kg / % / kg | – |
| `DURATION_PRESETS.targetDuration` | 5초 | 5 | 3600 | 0 | – | – |
| `.setDuration` | 15초 | 0 | 86400 | 0 | – | – |
| `.rest` | 15초 | 10 | 600 | 0 | – | 예 |

- 계산 규칙(`stepValue`): snap이면 `+`는 현재 값보다 큰 가장 가까운 step 배수, `-`는 작은 가장 가까운 배수. 결과는 min~max로 자르고 precision으로 반올림한다. 빈 칸(null)에서 `+`/`-`는 min에서 시작한다(IA에 정의가 없어 정함).
- 직접 입력: blur 또는 Enter에 확정. `,`→`.`. 숫자가 아니면 이전 값으로 되돌린다. 빈 칸은 `allowEmpty`면 `null`, 아니면 오류 "값을 입력해 주세요". `clamp=false`에서 범위 밖이면 값은 보내고 오류 "min~max 사이로 입력해 주세요"를 보인다.
- DurationInput 직접 입력: 초 정수(`90`), `m:ss`(`1:30`, `0:90`→`01:30`), 표시 형식 `h:mm:ss`도 받는다.
- 접근성: 입력칸은 `role="spinbutton"` + `aria-valuenow/min/max/valuetext`, 위·아래 화살표로 증감. 버튼 이름은 "중량 2.5 kg 늘리기", "휴식 시간 15초 늘리기"처럼 단위를 읽기 쉽게 쓴다(영문 단위는 띄우고 한글 단위·%는 붙인다). 오류는 `aria-invalid` + `aria-describedby` + `role="alert"`.
- 버튼을 0.5초 이상 누르면 0.1초마다 반복 증감하고, 경계에 닿으면 멈춘다. 반복 뒤 손을 뗄 때의 click은 세지 않는다.
- DurationInput의 `inputMode`는 `numeric`이다. 모바일 숫자 키패드에는 `:`가 없으므로 초 정수 입력이 기본 경로다.

## 3. BottomSheet (3.2절)

- `useMediaQuery('(min-width: 48rem)')`로 md 이상은 Dialog, 미만은 Drawer를 그린다. matchMedia가 없으면 Drawer.
- `busy` 또는 `dismissible=false`이면 `onOpenChange(false)`를 막고 ESC·배경 탭·드래그를 막는다. `busy`는 footer를 `<fieldset disabled>`로 감싸 안의 버튼을 모두 비활성으로 만든다(Primary 버튼 스피너는 호출한 쪽이 `BusyButton`으로 그린다).
- Drawer는 vaul 기본 자동 포커스 설정과 무관하게 열릴 때 시트 안 첫 조작 요소로 포커스를 옮긴다.

## 4. ConfirmDialog (3.3절)

- 열리면 `tone='destructive'`는 취소 버튼, 아니면 확인 버튼에 포커스. 배경 탭으로 닫히지 않는다.
- 확인 → `onConfirm` 실행 중에는 두 버튼 비활성, 확인 버튼 `aria-busy`, 200ms 넘으면 스피너. ESC로 닫히지 않는다.
- 실패하면 다이얼로그를 유지하고 오류 문구(기본 "작업을 완료하지 못했어요. 다시 시도해 주세요.", `errorMessage`로 바꿈)를 보이고 확인 라벨을 "다시 시도"로 바꾼다. 예외 메시지는 콘솔에만 남긴다.
- `children`은 설명 아래 보조 영역(가져오기 덮어쓰기의 "먼저 현재 데이터 내보내기" 버튼 등, 5.4절).

## 5. EmptyState (3.4절)

- variant별 기본 아이콘: empty `Inbox`, no-results `SearchX`, error `TriangleAlert`(빨강). error는 `role="alert"`, 제목 기본 "불러오지 못했어요".
- `action.disabled`이면 `disabledReason`을 버튼 아래에 보이고 `aria-describedby`로 버튼에 연결한다.

## 6. toast (3.5절)

- 화면 코드는 `notify.success / info / error(message, { action, duration, onDismiss, id })`만 쓴다. 기본 시간: success·info 3000ms, 액션 있음 5000ms, error 6000ms.
- `notify.undoable(message, onUndo)`: `실행 취소` 액션이 붙은 5초 토스트(5.4절 삭제 후 패턴).
- 카드는 `toast.custom`으로 `ToastCard`를 그린다. success·info는 `role="status"`·`aria-live="polite"`, error는 `role="alert"`·`aria-live="assertive"`. 아이콘으로 종류를 함께 구분한다.
- 액션 실행 중에는 액션·닫기 버튼 비활성(+200ms 뒤 스피너). 끝나면 토스트를 닫고, 실패하면 새 오류 토스트 "작업을 완료하지 못했어요"로 알린다.
- 동시에 최대 3개(`visibleToasts`), 넘치면 `notify`가 가장 오래된 토스트를 닫는다.

## 7. 삭제 확인 패턴 (5.4절)

| 대상 | 사용법 |
| --- | --- |
| 독립 레코드 삭제 | `ConfirmDialog tone="destructive" confirmLabel="삭제"` → 성공 후 목록으로 replace 이동 → `notify.undoable('…을 삭제했어요', restore)` |
| 편집 중 하위 항목 | 확인 없이 즉시 제거 → `notify.undoable(…)` |
| 변경 사항 버리기·세션 종료 | `ConfirmDialog`(`버리기`, `종료`) |

## 8. 저장 실패 처리 (5.5절)

- `isQuotaExceededError(error)`: 오류 이름 `QuotaExceededError`(Firefox `NS_ERROR_DOM_QUOTA_REACHED` 등 포함) 또는 `DOMException.code === 22`. Dexie가 감싼 오류는 `inner`, 표준 오류는 `cause`를 따라 최대 5단계까지 찾는다.
- `notifySaveFailure(error, { onRetry, onOpenSettings })`: 콘솔에 오류를 남기고

| 분류 | 토스트 |
| --- | --- |
| `quota` | "저장 공간이 부족해요. 데이터를 내보낸 뒤 공간을 확보해 주세요" + `설정으로`(onOpenSettings가 있을 때) |
| `domain` (`DomainError`) | 오류 클래스의 사용자용 문구, 액션 없음(다시 시도해도 같은 결과) |
| `unknown` | "저장하지 못했어요" + `다시 시도`(onRetry가 있을 때) |

- `runSave(save, options)`: 저장을 실행하고 실패하면 위 알림을 띄운 뒤 `{ ok: false, kind }`를 돌려준다(예외를 다시 던지지 않음). 입력 값 유지·화면 머무르기·버튼 다시 활성은 호출한 화면이 한다.
- 입력 검증 실패(Zod)는 토스트를 띄우지 않으므로 이 헬퍼를 쓰지 않는다(폼 인라인 오류).

## 9. 로딩 상태 (5.8절)

- `useDelayedFlag(active, 200, 300)`: active가 200ms 넘게 이어지면 true, 한 번 true면 최소 300ms 유지.
- `LoadingRegion({ loading, skeleton })`: 0~200ms 빈 영역, 그 뒤 스켈레톤, 로딩 중에는 children(EmptyState 포함)을 그리지 않고 `aria-busy="true"`.
- `BusyButton({ busy })`: 즉시 비활성 + `aria-busy`, 200ms 넘으면 라벨 앞 스피너.

## 10. 테스트

| 파일 | 확인 내용 |
| --- | --- |
| `stepper.test.ts` | snap(10→15, 15→10), 중량 999.5 + 2.5 → 1000, 부동소수 정리, 직접 입력 확정, 기본 설정 표 |
| `duration.test.ts` | `mm:ss`·`h:mm:ss` 표시, `m:ss`·초 정수·`0:90` 해석, 용도별 범위 |
| `NumberStepper.test.tsx` | 1000에서 멈춤·버튼 비활성, 직접 입력, 화살표 키, 빈 칸 오류, clamp=false, 비활성, aria 연결 |
| `DurationInput.test.tsx` | 휴식 시간 10 → + → 15, `0:90` → `01:30`, 범위 자르기, 형식 오류 되돌리기 |
| `BottomSheet.test.tsx` | Dialog·Drawer 각각: 포커스 이동, ESC 닫힘, busy 시 닫힘 차단, 오류 문구 |
| `ConfirmDialog.test.tsx` | 포커스 위치, ESC 닫힘, 실행 중 비활성, 실패 시 유지·"다시 시도" |
| `EmptyState.test.tsx`, `FilterChipGroup.test.tsx` | 기본/비활성/오류 상태, "전체" 칩 |
| `toast.test.tsx` | 실행 취소 클릭 시 콜백 호출(카드 단독, sonner 경유 둘 다), 액션 실패 처리 |
| `saveFailure.test.ts`, `Loading.test.tsx` | 용량 오류 판별·문구, 지연·최소 표시 시간 |

## 11. 남은 확인 사항

- 이 작업 환경에서는 의존성을 설치할 수 없어 test·lint·typecheck를 직접 실행하지 못했다. 첫 `pnpm install` 뒤 실행해 확인한다. 특히 jsdom에서 vaul Drawer(`BottomSheet.test.tsx`의 md 미만 경우)와 sonner 토스트 렌더링이 그대로 동작하는지 본다.
- 토스트 위치(`bottom-center`)는 하단 탭 바와 겹칠 수 있다. 앱 셸(탭 바) 작업에서 `offset`을 맞춘다.
- Android 뒤로 버튼으로 시트·다이얼로그 닫기는 Platform `backButton` 연결 작업에서 붙인다.

## 12. 시각 개선 변경 (FP-100)

기준: [ui-redesign.md](../5.improvements/ui-redesign.md) 4장. 공개 props와 접근성 역할·라벨은 바꾸지 않았다. 토큰은 [ui-tokens-v2.md](ui-tokens-v2.md)를 쓴다.

| 항목 | 반영 |
| --- | --- |
| Button | `shadow-xs` 제거, 반경 12px(`rounded-xl`), 아이콘 선 굵기 1.75. 높이(기본 44, lg 48, sm 36 + 히트 영역 44)는 그대로 |
| Input | `shadow-xs` 제거, 반경 12px. `input` 테두리 유지 |
| Dialog·AlertDialog·Drawer·ToastCard | 반경 16px, 테두리 대신 `shadow-float`(다크는 1px 테두리), 오버레이 `black/40`, 면은 `card` |
| FilterChipGroup | 선택 칩을 primary 채움에서 `accent` 면 + `accent-foreground` 글자로. 체크 아이콘은 그대로 |
| NumberStepper·StepperField | ± 버튼을 `secondary` 면으로, 입력칸은 `surface-2` 면. 버튼 크기 44/48px 그대로 |
| EmptyState | `surface-2` 원 64px 안에 아이콘 32px(오류는 `destructive-soft` 원). 오류의 다시 시도 버튼은 `secondary` |
| PageHeader | 뒤로 버튼·leading이 없으면 탭 루트로 보고 왼쪽 정렬 `text-xl` 700 제목. 하위 화면은 가운데 제목 유지. 하단 구분선은 스크롤했을 때만 보인다 |
| 하단 탭 | 면 `card`, 활성 탭 아이콘 뒤 `accent` pill, 활성 아이콘 굵기 2.25, 비활성 1.75. 체성분 아이콘 `Scale`에서 `Activity`로 |
| 사이드 내비 | 상단에 이니셜 원 + 앱 이름, 항목 pill 모양 |
| `Card`(신규) | `default`·`accent`·`primary` 변형. 테두리·그림자 없음 |
| `ListRow`(신규) | 최소 높이 56px, 왼쪽 시각 요소·제목·보조·오른쪽 값, 행 사이 구분선 |

보류

- `ProgressRing`·`ProgressBar`: 쓰는 화면(S-01, S-09, 루틴 진행)이 화면 작업(S2·S3)이라 그 작업에서 만든다.
- 카드·리스트 행을 호출부 화면에 적용하는 일(`rounded-lg border p-4` 교체)은 화면 작업에서 한다. 이 작업은 컴포넌트와 셸만 바꿨다.
- 사이드 내비 본문 최대 폭 880px(3.3절)은 탭 루트와 폼 화면을 나누는 기준이 화면별이라 보류한다.
- `outline` 변형 제거는 하지 않았다. 호출부 용도 정리는 화면 작업에서 한다.

확인

- `pnpm lint`, `typecheck`, `test`(104개 파일, 1588개), `build` 통과.
- 터치 대상: 버튼 높이 클래스(`h-11`, `h-12`, `size-11`, `size-12`, `hit-area`)와 탭·사이드 내비의 `touch-target`·`h-14`는 바꾸지 않았다. 새 `Card.test.tsx`는 Card·ListRow의 면 클래스와 내용을 확인한다.
- `pnpm e2e`(30개: a11y axe, smoke 포함) 통과. 360px·데스크톱, 라이트·다크 모두 serious·critical 위반 없음. 작업자 4명을 동시에 돌리면 S-02 a11y 점검이 5초 제한에 걸려 한 번 실패했다. 같은 화면은 단독(workers=1)과 workers=2에서 통과해 부하 때문에 시간이 부족했던 것으로 본다.
