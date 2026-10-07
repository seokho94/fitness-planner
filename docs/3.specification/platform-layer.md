# Platform 계층 1단계 구현

- 작업: FP-51 Platform 인터페이스와 웹·가짜 구현 (1단계 범위)
- 설계 기준: [Platform 인터페이스 설계](../1.architectur/mvp-design/platform-interface.md) (이하 **PI**)
- 작성일: 2026-10-02

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/platform/types.ts` | PI 3장 포트 인터페이스 10종(`backButton`~`systemUi`)과 `Platform` |
| `src/platform/index.ts` | `createPlatform()`. 1단계라 `isNativePlatform()` 자리에 `false`를 쓰고 웹 구현을 동적 import한다. 타입·`PlatformProvider`·`usePlatform` 재수출 |
| `src/platform/PlatformProvider.tsx`, `usePlatform.ts`, `platformContext.ts` | React context. Provider 밖에서 `usePlatform()`을 쓰면 오류 |
| `src/platform/web/*` | PI 4.10절 1단계 열 구현(아래 2장) |
| `src/platform/fake/index.ts` | `createFakePlatform(options)`. PI 8장 FK-1~7 |
| `src/domain/platform/restTimerNotifier.ts` | T6 `RestTimerNotifier` 인터페이스와 `createRestTimerNotifier(platform)` 뼈대(PI 3.9절) |
| `src/domain/platform/requestPersistOnce.ts` | 설치당 1회 저장소 보존 요청(T9 5.4절). `fp.persistRequestedAt` 기록 |
| `src/domain/platform/localPrefs.ts` | `LocalPrefs`(localStorage 구현, 메모리 구현) |
| `src/buildConstants.d.ts`, `vite.config.ts` | 빌드 상수 `__APP_VERSION__`(package.json version), `__APP_BUILD__`(커밋 해시 7자리, git 없으면 `dev`) |

## 2. 웹 구현 (1단계)

| 포트 | 동작 |
| --- | --- |
| `backButton` | no-op. `onBack`은 해제 함수만 돌려준다 |
| `appState` | `visibilitychange`(visible/hidden), `pageshow`(`persisted=true`). 복귀 이벤트는 500ms 안 중복 무시. DOM 리스너는 구독자가 있을 때만 붙인다 |
| `notifications` | `permissionState()`·`requestPermission()` 모두 `'unsupported'`, `schedule()`은 `false`, 나머지 no-op |
| `haptics` | `navigator.vibrate`(없으면 no-op). `impact`는 10/20/30ms로 근사 |
| `sound` | Web Audio 0.3초 비프. `init()`에서 첫 `pointerdown`/`keydown` 때 `AudioContext`를 만들고 `resume()` |
| `wakeLock` | Screen Wake Lock. 켜 둔 상태에서 탭이 다시 보이면 다시 요청. 호출 시점은 미정(PI 4.5절) |
| `files` | `exportFile`: Blob → `<a download>` 클릭 → 다음 틱 `revokeObjectURL`, `'saved'`. `pickImportFile`: `<input type="file">`, `cancel` 또는 포커스 복귀 후 파일 없음 → `null` |
| `storage` | `navigator.storage`의 `persisted/persist/estimate`. 없으면 `'unsupported'`/`false`/`null` |
| `appInfo` | 빌드 상수 |
| `systemUi` | `systemUiPort.ts`가 포트를 만든다. 상태 바는 FP-50의 `systemUi.ts` `setStatusBarStyle()`(theme-color meta의 `media`를 지우고 `#FFFFFF`/`#09090B`로 바꿈)을 그대로 쓰고, meta가 없으면 하나 만든다. 안전 영역은 `env(safe-area-inset-*)` 계산값. `hideSplash` no-op |

모든 메서드는 예외를 던지지 않고 콘솔 기록 후 대체 동작을 한다(PI P-3).

## 3. 가짜 구현

- 옵션(FK-3): `notificationPermission`, `requestPermissionResult`, `exportResult`, `importFile`, `persistence`, `persistResult`, `estimate`, `wakeLockSupported`, `appInfo`, `safeAreaInsets`, `failOn`. 기본값은 모두 지원·허용(`persistence`만 `'not-persisted'`에서 시작해 요청이 허용되면 `'persisted'`).
- 기록(FK-2): `calls`(메서드 이름 순서), `notifications.scheduled/requested`, `haptics.vibrations/impacts`, `sound.played`, `wakeLock.awake`, `files.exported`, `storage.persistRequests`, `systemUi.statusBarStyle/splashHidden`, `backButton.defaultActions/exited`.
- 상태 조작: 위 필드와 `notifications.permission`, `storage.persistence` 등을 테스트가 직접 바꾼다.
- 이벤트(FK-4): `appState.emitForeground/emitBackground()`, `backButton.press()`, `notifications.emitTap(route)`.

## 4. 경계 검사

- ESLint `no-restricted-properties`: `src/platform/**` 밖에서 `navigator.vibrate`·`navigator.storage`·`navigator.wakeLock` 금지.
- `src/test/platformBoundary.test.ts`: `import.meta.glob`으로 `src` 소스를 읽어 같은 패턴(`navigator?.storage` 포함)을 grep한다.

## 5. 남은 확인 사항

- 작업 환경에 의존성이 설치되어 있지 않아(`pnpm install` 실행 불가) test·lint·typecheck를 직접 돌려 보지 못했다. 의존성 설치 후 확인한다.
- `PlatformProvider`가 `--fp-safe-*` CSS 변수를 넣는 일(PI 4.9절), `platform.init()`·`requestPersistOnce()` 부트 연결(LC 2장), `ensureRestNotificationPermission()`(PI 5장)은 후속 작업에서 한다.
