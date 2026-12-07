# 앱 셸: 라우팅·반응형 레이아웃·뒤로 가기·ErrorBoundary

- 작업: FP-52 (상위: FP-37 프로젝트 기반 구축)
- 설계 기준: [공통 UI·IA·내비게이션 명세](../1.architectur/mvp-design/ia-navigation.md) (이하 **IA**) 1~2장, [앱 생명주기](../1.architectur/mvp-design/app-lifecycle.md) (이하 **LC**) 2.3절 7단계, [Platform 인터페이스](../1.architectur/mvp-design/platform-interface.md) (이하 **PI**) 4.1절·4.9절
- 작성일: 2026-10-07

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/App.tsx` | `AppErrorBoundary` + `RouterProvider`. 라우터는 `createAppRouter()`(`createBrowserRouter`)로 한 번만 만든다 |
| `src/app/routes.tsx` | IA 2.2절 라우트 전체. 각 라우트 `handle`에 화면 정보(`ScreenHandle`)를 둔다. `*`는 `/`로 대체 이동 |
| `src/app/pages/PlaceholderPage.tsx` | S-01~S-16 자리 표시(`PlaceholderPage`), 선택 모드 부모(`PickerHostPage`: `<Outlet context>`), 선택 모드 S-02(`ExercisePickerRoute`: `useOutletContext`) |
| `src/app/layout/AppLayout.tsx` | 하단 탭/사이드 내비 전환, 탭 바 표시 규칙, 콘텐츠 폭, ESC·Android 뒤로 처리, `ActiveSessionBar`·토스트 자리 |
| `src/app/layout/NavLinks.tsx`, `navItems.ts` | `BottomTabBar`, `SideNav`, 5개 탭 정의와 URL 접두어로 활성 탭 고르기 |
| `src/app/layout/PageHeader.tsx` | 고정 헤더(뒤로 버튼·제목·액션 최대 2개) |
| `src/app/layout/slots.tsx` | `ActiveSessionBar`(S9에서 연결, 지금은 그리지 않음), `ToasterSlot`(Sonner 넣을 자리) |
| `src/app/navigation/screenHandle.ts` | `ScreenHandle` 타입, `useCurrentScreen()`(가장 깊은 화면), `useOwnScreen()`(이 컴포넌트를 그리는 라우트의 화면) |
| `src/app/navigation/useBackNavigation.ts` | `useNavigateBack()`, `useHeaderBack()` |
| `src/app/navigation/useUnsavedChangesBlocker.ts`, `DiscardChangesDialog.tsx` | `useBlocker` 기반 '변경 사항을 버릴까요?' |
| `src/app/navigation/overlayStack.ts` | 오버레이 스택과 `useOverlay(open, onClose)` |
| `src/app/ErrorBoundary.tsx` | `ErrorScreen`, `RouteErrorScreen`(최상위 라우트 `errorElement`), `AppErrorBoundary`(라우터 밖) |
| `src/ui/hooks/useMediaQuery.ts` | `useMediaQuery`, `DESKTOP_QUERY`(`min-width: 1024px`) |
| `src/styles/globals.css`, `index.html` | `--fp-safe-top/right/bottom/left` = `env(safe-area-inset-*, 0px)`, `viewport-fit=cover` |

## 2. 화면 정보 (`ScreenHandle`)

| 필드 | 뜻 |
| --- | --- |
| `screen`, `title` | 화면 ID, 헤더 제목 |
| `tabBar` | IA 1.2절 탭 바 표시 여부. 선택 모드 S-02 자식 라우트는 `false` |
| `hideAllNav` | S-08과 그 아래 선택 모드: 모든 폭에서 내비게이션 숨김(IA 1.3절) |
| `parent(params)` | IA 2.1절 부모 경로. 없으면 탭 루트(뒤로 버튼 없음) |
| `alwaysParent` | S-08·S-10: 기록과 상관없이 홈으로(IA 2.4절) |

부모 경로: S-02 둘러보기 → `/routines`, S-03·S-04(추가) → `/exercises`, S-04(편집) → `/exercises/:id`, S-06·S-07 → `/routines`, 선택 모드 S-02 → 부모 화면, S-08·S-10 → `/`, S-12·S-13 → `/history`, S-15 → `/body`.

## 3. 동작 규칙

- **탭 바·사이드 내비**: 탭 바는 가장 깊은 화면의 `tabBar`가 `true`이고 폭이 1024px 미만일 때만 그린다. 1024px 이상은 `SideNav`(240px)만 그리며, 탭 바를 숨기는 화면에서도 보인다. 폭 판단은 CSS 클래스가 아니라 `useMediaQuery`로 해서 DOM에 한쪽만 있다.
- **콘텐츠 폭**: 전체 폭 → `md` 640px → `lg` 720px 가운데 정렬. 탭 바가 있으면 아래에 `56px + --fp-safe-bottom` 여백.
- **헤더 뒤로**: 앱 안 이동 기록이 있으면 `navigate(-1)`, 없으면 부모 경로로 `replace` 이동. 기록 판단은 브라우저 라우터의 `history.state.idx > 0`, 그 값이 없는 메모리 라우터(테스트)는 `location.key !== 'default'`.
- **오버레이 스택**: `useOverlay`로 연 순서대로 쌓는다. `AppLayout`이 `document` ESC와 `platform.backButton.onBack`을 받아 맨 위부터 닫는다. 선택 모드 S-02도 맨 아래 층으로 올라가며, 닫으면 헤더 뒤로와 같이 부모로 돌아간다. 이후 Radix `Dialog`/`Drawer`에 붙일 때는 `onEscapeKeyDown`에서 `preventDefault()`해 이중으로 닫히지 않게 한다.
- **Android 뒤로**(오버레이가 없을 때): 홈 → `exitApp()`, 다른 탭 루트 → 홈, 그 밖 → 헤더 뒤로와 같음. 웹 `backButton`은 호출되지 않는다(PI 4.1절).
- **변경 사항 확인**: `useUnsavedChangesBlocker(isDirty)`는 폼 경로 밖으로 나가는 이동만 막는다. 폼 아래 자식 라우트(선택 모드 S-02)로 가는 이동은 막지 않는다. 다이얼로그는 임시 마크업이며 공통 `ConfirmDialog`가 생기면 바꾼다.
- **ErrorBoundary**: 라우트 안 렌더 오류는 최상위 라우트 `errorElement`(`RouteErrorScreen`)가, 라우터 밖 오류는 `AppErrorBoundary`가 잡아 같은 `ErrorScreen`("문제가 생겼어요" + `다시 불러오기` = `location.reload()`)을 보여 준다.

## 4. 테스트

| 파일 | 확인하는 것 |
| --- | --- |
| `src/app/routes.test.tsx` | IA 2.1절 전 경로의 자리 표시 페이지, 없는 경로 → `/`, 탭 바 표시/숨김, 활성 탭, 360px/1024px 내비 전환, S-08 내비 숨김, `/history/sessions/:id` 딥 링크 뒤로 → `/history`, 기록 있을 때 뒤로, ESC·Android 뒤로 |
| `src/app/ErrorBoundary.test.tsx` | 라우트 렌더 오류와 라우터 밖 렌더 오류에서 오류 화면, 다시 불러오기 |
| `src/app/navigation/useUnsavedChangesBlocker.test.tsx` | 막기·취소·버리기·ESC, 자식 라우트는 막지 않음 |
| `src/app/navigation/overlayStack.test.ts` | 스택 순서 |

반응형 테스트는 jsdom에 `matchMedia`가 없어 `src/app/testUtils.tsx`의 `setViewportWidth()`로 흉내 낸다.

## 5. 후속 작업으로 남긴 것

- `PlatformProvider`가 `getSafeAreaInsets()` 값으로 `--fp-safe-*`를 덮어쓰는 일(PI 4.9절, Android 보완)
- 진행 중 세션 바 내용과 홈 탭 점 배지(S9), Sonner `Toaster`와 `notify` 래퍼
- S-08 진입 조건(진행 중 세션 없으면 `/`), S-10·S-12 대체 이동, S-04 기본 운동 편집 대체 이동, S-15 `?from=home` 복귀
