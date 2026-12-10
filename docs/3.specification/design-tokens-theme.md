# 디자인 토큰·테마(라이트/다크) 구현

- 작업: FP-50 (상위: FP-37 프로젝트 기반 구축)
- 작성일: 2026-10-02
- 기준 문서
  - [디자인 시스템·디자인 토큰](../1.architectur/design-system/design-tokens.md)(이하 S2) 3~8장, 8.5절 초안, 9장
  - [데이터 입출력·설정 명세](../2.feature/mvp-spec/data-io-settings.md)(이하 T9) 5.5절 화면 테마(F-SE-01)
  - [Platform 인터페이스](../1.architectur/mvp-design/platform-interface.md) 4.9절 `systemUi`

## 1. 파일

| 파일 | 내용 |
| --- | --- |
| `src/styles/globals.css` | S2 8.5절 초안. shadcn/ui 변수 + 의미 색(3.3) + 도메인 상태 별칭(3.4) + 부위 13색(3.5) + 체성분 차트(8.2)의 라이트(`:root`)/다크(`.dark`) 값, `@theme inline` Tailwind 연결, 글꼴·글자 크기(5.1~5.2), `tabular-nums`(5.3), 입력칸 16px(5.4), 라운드(6.2), 터치 대상 유틸리티(6.4), 모션 토큰·`prefers-reduced-motion`(7장), 테마 전환 중 색 전환 끄기 클래스 |
| `src/styles/tokens.test.ts` | `globals.css`를 그대로 읽어 ① S2 3장 토큰이 모두 `--color-*`로 연결됐는지 ② S2 4장 명도 대비 쌍(부위 13색 포함)이 라이트·다크 모두 기준을 넘는지 검사 |
| `index.html` | `theme-color` 기본 `<meta>` 2개(S2 9장), 첫 화면 깜빡임 방지 인라인 스크립트(T9 5.5.3절 그대로) |
| `src/ui/theme/themeController.ts` | 테마 선택값 읽기·저장, 적용 테마 계산, `<html>` `dark` 클래스 토글, 시스템 테마 `change` 구독, 상태 바 스타일 호출 |
| `src/ui/theme/useTheme.ts` | 화면 코드용 훅. `{ preference, applied, setPreference }` |
| `src/ui/theme/usePrefersReducedMotion.ts` | S2 7장의 JS 쪽 움직임 줄이기 판단 훅 |
| `src/platform/web/systemUi.ts` | `setStatusBarStyle(style)` 웹 구현. `<meta name="theme-color">`의 `media`를 지우고 `--background` HEX로 바꾼다 |
| `src/main.tsx` | `globals.css` import, `startThemeController()` 호출 |

`components.json`, `.prettierrc.json`의 스타일시트 경로도 `src/styles/globals.css`로 바꿨다.

## 2. Tailwind 클래스

`@theme inline`의 `--color-<토큰>: var(--<토큰>)` 연결로 다음 클래스를 쓸 수 있다(`bg-`, `text-`, `border-`, `fill-`, `stroke-`, `ring-` 등 모든 색 유틸리티).

| 묶음 | 예 |
| --- | --- |
| shadcn/ui | `bg-primary`, `text-primary-foreground`, `text-muted-foreground`, `border-input`, `bg-sidebar` |
| 의미 색(3.3) | `text-success`, `bg-warning-soft`, `text-info-soft-foreground`, `bg-destructive-soft`, `text-destructive-foreground` |
| 도메인 상태(3.4) | `text-plan-done`, `text-plan-missed`, `ring-plan-today`, `bg-set-done-soft`, `border-unsaved` |
| 차트(8장) | `fill-chart-1`, `stroke-chart-weight`, `fill-chart-fat` |
| 부위(3.5) | `bg-muscle-chest`, `bg-muscle-full-body` |
| 글자 | `text-num-lg`, `text-num-xl`, `text-num-display`(굵기 600·자간 -0.01em 포함) |
| 모션 | `ease-out`, `ease-in`, `ease-sheet`. 길이는 `duration-(--duration-fast)`처럼 CSS 변수로 쓴다 |
| 터치 대상(6.4) | `touch-target`(최소 44px), `touch-target-lg`(최소 48px), `hit-area`(보이는 크기는 그대로, 히트 영역만 44px) |

## 3. 테마 적용 흐름

1. **첫 페인트 전**: `index.html` 인라인 스크립트가 `localStorage['fp.theme']`(없거나 허용값이 아니거나 읽기 실패 시 `system`)과 `matchMedia('(prefers-color-scheme: dark)')`로 적용 테마를 정해 `<html>`에 `dark`를 붙이고 `theme-color`를 맞춘다.
2. **앱 시작**: `main.tsx`의 `startThemeController()`가 같은 계산을 다시 한다. 인라인 스크립트와 결과가 같으므로 클래스는 바뀌지 않는다(깜빡임 없음, 테스트로 확인). 이때 `setStatusBarStyle(적용 테마)`를 한 번 부른다.
3. **시스템 테마 변경**: 시작 때 한 번 등록한 `change` 리스너가 선택값이 `system`일 때만 즉시 적용한다.
4. **선택값 변경**: `setPreference(pref)` → `fp.theme` 저장 → 적용 → `setStatusBarStyle`. 저장이 실패하면 이번 실행에는 적용하고 `false`를 돌려준다(오류 토스트는 S-16에서 띄운다).
5. **전환 효과**: 클래스를 바꾸는 순간 `<html>`에 `fp-theme-switching`을 붙여 색 전환을 끄고 다음 프레임에 뗀다.

## 4. 확인 방법

- `npm test` — `src/styles/tokens.test.ts`(토큰 연결·명도 대비), `src/ui/theme/themeController.test.ts`(인라인 스크립트 실행 결과, matchMedia 모킹으로 OS 다크 모드 변경 즉시 반영, 저장 실패, 전환 클래스, `useTheme` 갱신)
- 수동: 개발자 도구에서 `localStorage.setItem('fp.theme', 'dark')` 후 새로 고침 → 흰 화면 없이 다크. `system`으로 두고 OS(또는 DevTools Rendering 패널 `prefers-color-scheme`) 다크 모드를 바꾸면 바로 바뀐다.

## 5. 남은 일

- **Pretendard 글꼴 파일(self-host)**: 이 작업 환경에서 글꼴 파일·패키지를 받을 수 없어 넣지 않았다. 지금은 `--font-sans` 대체 글꼴 순서대로 보인다. S2 5.1절대로 동적 서브셋 CSS + woff2와 라이선스 파일을 넣고 `globals.css` 앞부분에서 import한다. 이슈로 남겼다: `docs/4.issue/pretendard-font-self-host.md`(FP-91).
- **앱 복귀 시 시스템 테마 다시 읽기(T9 5.5.4절)**: `themeController.refreshSystemTheme()`을 만들어 두었다. Platform `appState.onForeground`가 생기면 연결한다.
- **Platform `systemUi` 연결**: `SystemUiPort`가 아직 없어 `themeController`는 웹 `setStatusBarStyle`을 기본으로 쓴다. Platform 작업에서 `createThemeController({ setStatusBarStyle: platform.systemUi.setStatusBarStyle })`로 바꾼다. 웹 구현은 `src/platform/web/systemUi.ts`의 함수를 그대로 쓴다.
- ~~**차트 색 lint 규칙(T9 5.5.6절)**~~: FP-72에서 추가했다([공통 차트 컴포넌트](chart-components.md) 3장).
- 이 작업 환경에는 의존성이 설치되어 있지 않아(`node_modules` 없음, 설치 명령 불가) 테스트·빌드를 직접 돌려 보지 못했다. 처음 설치한 환경에서 `npm test`, `npm run build`로 확인한다.

## 변경 이력

- 2026-12-10 FP-99: 색·반경·그림자·글꼴 토큰 값을 [ui-tokens-v2.md](ui-tokens-v2.md)로 바꿨다. 이 문서의 값 표는 이전 값이고, 현재 값은 `globals.css`와 새 문서를 따른다. Pretendard self-host도 적용됐다(5절 "남은 일"의 글꼴 항목 해소).
