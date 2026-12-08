# 앱 셸(FP-52)과 공통 컴포넌트(FP-54)를 합친 뒤 남은 불일치

- 상태: 열림
- 관련 작업: FP-52 앱 셸, FP-54 공통 컴포넌트
- 기준 문서: `docs/1.architectur/mvp-design/ia-navigation.md` 1.4·3.5·3.6절
- 발견: 2026-12-07, 두 작업을 `agile/integration`에 머지하고 검사할 때

두 작업은 서로의 코드가 없는 상태에서 따로 만들어졌다. 머지한 뒤 lint·typecheck·test·build는 모두 통과한다. 아래 3건은 검사에 걸리지 않지만 IA 문서와 다르거나 코드가 중복된다.

## 1. 토스트 위치가 IA 규칙을 따르지 않는다

### 현상

- IA 1.4절은 토스트를 모바일에서 탭 바(또는 하단 액션 영역) 위 8px에, PC에서 오른쪽 아래에 두도록 정했다.
- `src/ui/components/common/AppToaster.tsx`는 `position="bottom-center"`로 고정돼 있고 offset이 없다. 모바일에서 하단 탭 바(높이 3.5rem)와 겹친다.
- 위치 규칙은 `src/app/layout/slots.tsx`의 `ToasterSlot`에만 있다. `ToasterSlot`은 빈 div만 그리고, 토스트는 그 안에 그려지지 않는다.

### 원인

- FP-52를 만들 때는 Sonner가 없어 자리만 잡았다(`docs/3.specification/app-shell.md` 5절).
- FP-54를 만들 때는 앱 셸이 없어 Toaster를 `App.tsx`에 두고, offset 조정을 앱 셸 작업으로 넘겼다(`docs/3.specification/common-components.md` 11절).
- 머지할 때 `App.tsx` 충돌은 FP-52의 라우터·ErrorBoundary 셸 안에 `AppToaster`를 함께 넣는 것으로만 풀었다. 위치 규칙은 옮기지 않았다.

### 해결 방법 (제안)

1. `AppToaster`를 `App.tsx`에서 빼고 `AppLayout`의 `ToasterSlot` 자리에 둔다. 탭 바가 보이는지(`showTabBar`)는 라우터 안에서만 알 수 있다.
2. `useMediaQuery(DESKTOP_QUERY)`로 `position`을 바꾼다. PC(1024px 이상)는 `bottom-right`, 그 아래는 `bottom-center`로 둔다.
3. 아래 여백은 탭 바가 보이면 `calc(3.5rem + var(--fp-safe-bottom) + 0.5rem)`, 숨겨지면 `calc(var(--fp-safe-bottom) + 0.5rem)`로 준다.
   - sonner 2.0.8은 600px 이하에서만 `mobileOffset`을 쓰고, 그보다 넓으면 `offset`을 쓴다. 앱의 모바일·PC 경계는 1024px이므로 601~1023px 구간을 위해 `offset`과 `mobileOffset` 둘 다 정한다.
   - 하단 고정 액션 영역(S-04·S-06·S-15)이 생기면 그 높이를 더한다.
   - 진행 중 세션 바(`ActiveSessionBar`)는 탭 바 바로 위에 붙는다. 세션 바가 보일 때 그 높이도 더할지는 IA에 없다(확인 필요).
4. `ToasterSlot`은 지우거나 `AppToaster`를 감싸는 컴포넌트로 바꾼다.
5. 탭 바가 보이는 화면, 숨겨진 화면, PC 폭에서 Toaster에 넘기는 위치 값을 확인하는 테스트를 더한다.

## 2. 단일 선택 필터 칩의 접근성 속성이 IA 문서와 다르다

### 현상

- IA 3.6절 상태 표는 칩에 `aria-pressed="false"`/`"true"`를 쓰도록 정했다. 단일 선택과 복수 선택을 나누지 않는다.
- 설치된 radix-ui 1.8.2의 ToggleGroup은 두 경우를 다르게 그린다.

| `type` | 그룹 역할 | 칩 역할 | 선택 상태 속성 | IA와 일치 |
| --- | --- | --- | --- | --- |
| `multiple` | `toolbar` | `button` | `aria-pressed` | 일치 |
| `single` | `radiogroup` | `radio` | `aria-checked` (`aria-pressed`는 지운다) | 다름 |

- `FilterChipGroup.test.tsx`의 단일 선택 테스트는 칩을 `getByText`로 찾는다. 역할과 선택 상태 속성은 확인하지 않는다.
- FP-54 테스트는 복수 선택 그룹의 역할을 `group`으로 기대했다. 머지할 때 실제 역할인 `toolbar`로 고쳤다.

### 원인

Radix는 하나만 고르는 묶음을 WAI-ARIA 라디오 패턴으로 그린다. IA 문서는 이 동작을 확인하지 않고 쓰였다.

### 선택지 (사용자 결정 필요)

- A. IA 3.6절을 라이브러리 동작에 맞춘다(권장). 단일 선택은 `role="radio"` + `aria-checked`로 적는다. 코드는 그대로 두고 단일 선택의 역할·속성을 확인하는 테스트를 더한다. 스크린리더가 "라디오 버튼, 2개 중 1번째"처럼 읽어 하나만 고를 수 있다는 것도 전달된다.
- B. 컴포넌트를 IA에 맞춘다. 단일 선택도 `type="multiple"`로 그리고 `onValueChange`에서 마지막 값 하나만 남긴다. 코드가 늘고, "하나만 고를 수 있다"는 정보가 보조 기술에 전달되지 않는다.

## 3. `useMediaQuery` 훅이 두 벌 있다

### 현상

| 파일 | 만든 작업 | 같이 둔 상수 | 쓰는 곳 |
| --- | --- | --- | --- |
| `src/ui/hooks/useMediaQuery.ts` | FP-52 | `DESKTOP_QUERY` = `(min-width: 1024px)` | `src/app/layout/AppLayout.tsx` |
| `src/ui/lib/useMediaQuery.ts` | FP-54 | `MD_UP_QUERY` = `(min-width: 48rem)` | `src/ui/components/common/BottomSheet.tsx` |

두 파일의 `useMediaQuery` 본문(`useSyncExternalStore` + `matchMedia`)은 같다.

### 해결 방법 (제안)

`src/ui/hooks/useMediaQuery.ts` 하나로 합치고 두 상수를 함께 둔다. `src/ui/lib/`에는 `utils.ts`만 남기고, `BottomSheet.tsx`의 import를 바꾼다.

## 4. 확인

- 2026-12-08 dev(568ebd4)에서 `pnpm install --frozen-lockfile`, lint, typecheck, test(41개 파일, 626개), build를 실행했고 모두 통과했다.
- `common-components.md` 11절의 "test·lint·typecheck를 직접 실행하지 못했다"는 이 검사로 확인이 끝났다. 머지 전에 고친 2건(StepperField의 `react-hooks/refs` 린트 오류, 칩 그룹 역할 테스트)은 `6d47c0c`에 있다.
