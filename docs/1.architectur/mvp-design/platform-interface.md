# Platform 인터페이스 설계 (웹·Capacitor 차이 흡수 계층)

- 작업: FP-31 (상위: FP-22 MVP 명세 정합성 확보 및 누락 설계 보완)
- 작성일: 2026-10-01
- 상태: 초안
- 기준 문서
  - [사전조사 종합 요약](../pre-research-summary.md) 4.1절(플랫폼 의존 코드 격리), 4.2절(레이어 구조), 5장 로드맵(1단계 웹 MVP, 2단계 Android), C-6(휴식 타이머 알림), R-1(WebView 데이터 유실), R-6(웹 백그라운드 타이머)
  - [공통 UI·IA·내비게이션 명세](./ia-navigation.md) (이하 **IA**) 2.4절(뒤로 가기), 4장(와이어프레임 표기), 5.6절(접근성: 타이머 종료 알림)
  - [앱 시작 순서·로컬 DB 수명주기](./app-lifecycle.md) (이하 **LC**) 2장 5·6단계, 6장(포그라운드 복귀)
  - [운동 세션 기록(F-WS)](../../2.feature/mvp-spec/workout-session.md) (이하 **T6**) 3.2절(S-09), 4.4.4절(AN-1~9, 웹 타이머), 7장(화면 꺼짐 방지)
  - [데이터 내보내기·가져오기와 설정](../../2.feature/mvp-spec/data-io-settings.md) (이하 **T9**) 4장(파일 저장·공유), 5.1절(앱 정보), 5.4절(`storage.persist`)
  - [MVP 명세 인덱스](../../2.feature/mvp-spec/README.md) 5장 E-15(웹 백그라운드 알림, 화면 꺼짐 방지)

사전조사 4.2절은 `src/platform/{web,capacitor}`를 두지만 인터페이스를 정하지 않았다. 기능 명세는 뒤로 가기(IA 2.4절), 휴식 타이머 알림·진동(T6 AN-*), 파일 저장·공유(T9 4장), 저장소 보존(T9 5.4절), 화면 꺼짐 방지(E-15)를 각자 언급한다.
이 문서는 그 기능들을 **하나의 `Platform` 인터페이스**로 모으고, 기능마다 웹·Android 구현 방식, 지원하지 않을 때의 대체 동작, 구현 단계, 테스트용 가짜 구현 규칙을 정한다.
각 기능의 **언제 부르는가**(화면·도메인 규칙)는 원래 문서에 있고, 여기서는 **어떻게 부르고 플랫폼마다 어떻게 동작하는가**만 정한다.

**외부 API 표기**: Capacitor 플러그인 이름·메서드·옵션과 브라우저 API 동작은 작성자가 알고 있는 내용으로 적었다. 이런 서술에는 **(기준 시점 2026-10, 도입 전 확인 필요)** 를 붙이고, 표에서는 `†`로 줄여 표시한다. 플러그인을 설치하기 전에 공식 문서·릴리스 노트로 다시 확인한다(9장).

---

## 1. 원칙

| # | 원칙 |
| --- | --- |
| P-1 | 화면·도메인·서비스 코드는 `@capacitor/*`, `navigator.wakeLock`, `navigator.storage`, `navigator.vibrate`, `document.visibilityState` 같은 플랫폼 API를 **직접 부르지 않는다**. `Platform` 객체만 부른다(사전조사 4.1절). |
| P-2 | `@capacitor/*` import는 `src/platform/capacitor/` 안에서만 허용한다. ESLint `no-restricted-imports`로 막는다. |
| P-3 | 모든 메서드는 **실패해도 앱을 멈추지 않는다.** 지원하지 않으면 정해진 대체 동작(no-op 또는 `'unsupported'` 반환)을 하고 예외를 던지지 않는다. 예외는 사용자 취소처럼 결과값으로 바꾼다(예: 공유 시트 닫기 → `'cancelled'`). 예상하지 못한 오류는 콘솔 기록 후 대체 동작으로 처리한다. |
| P-4 | 지원 여부는 메서드 호출 전에 화면이 따로 묻지 않아도 되게 한다. 꼭 화면을 바꿔야 하는 경우(예: S-16 보존 상태 문구)만 상태값(`'unsupported'`, `'app-storage'`)을 돌려준다. |
| P-5 | 구현체 선택은 앱 시작 때 한 번만 한다(`Capacitor.isNativePlatform()`, 2.3절). 화면 코드에서 `if (isAndroid)` 분기를 하지 않는다. 플랫폼에 따라 문구가 달라야 하면 `appInfo.platform` 값을 쓴다. |
| P-6 | 이벤트 구독 메서드는 모두 **해제 함수(`Unsubscribe`)** 를 돌려준다. React 컴포넌트는 `useEffect` 정리 함수에서 해제한다. |

---

## 2. 구조

### 2.1 레이어

```mermaid
flowchart TD
    UI["화면 (React 컴포넌트, 훅)"]
    SVC["도메인 서비스<br/>RestTimerNotifier, requestPersistOnce, exportBackup"]
    PORT["Platform 인터페이스<br/>src/platform/types.ts"]
    WEB["웹 구현<br/>src/platform/web"]
    CAP["Capacitor 구현<br/>src/platform/capacitor"]
    FAKE["가짜 구현 (테스트)<br/>src/platform/fake"]

    UI --> SVC
    UI --> PORT
    SVC --> PORT
    PORT -.구현.-> WEB
    PORT -.구현.-> CAP
    PORT -.구현.-> FAKE
```

- 화면은 단순 호출(진동, 화면 꺼짐 방지, 뒤로 가기 구독)은 `Platform`을 바로 쓴다. 규칙이 붙는 기능(휴식 알림 예약·권한 1회 요청, 보존 요청 1회, 백업 파일 만들기)은 도메인 서비스를 거친다.
- T6 4.4.4절의 `RestTimerNotifier`와 T9 4.1절의 `FilePort`는 이 문서의 인터페이스로 흡수한다(3.2절, 3.5절). 두 문서의 메서드 이름·의미는 그대로 유지한다.

### 2.2 파일 배치 (초안)

```text
src/platform/
  types.ts                 # 3장 인터페이스 (플랫폼 API import 없음)
  index.ts                 # createPlatform(): 구현체 선택 (2.3절)
  PlatformProvider.tsx     # React context, usePlatform() 훅
  web/                     # 1단계
    index.ts  backButton.ts  appState.ts  notifications.ts  haptics.ts
    sound.ts  wakeLock.ts  files.ts  storage.ts  appInfo.ts  systemUi.ts
  capacitor/               # 2단계 (@capacitor/* import는 여기만)
    index.ts  ...          # 웹 구현을 재사용할 수 있는 포트는 web/에서 가져온다
  fake/                    # 테스트 전용 (8장)
    index.ts
src/domain/platform/
  restTimerNotifier.ts     # T6 RestTimerNotifier (3.2절 포트 조합)
```

### 2.3 구현체 선택

```ts
// src/platform/index.ts (초안)
import { Capacitor } from '@capacitor/core';
import type { Platform } from './types';

export async function createPlatform(): Promise<Platform> {
  if (Capacitor.isNativePlatform()) {
    const { createCapacitorPlatform } = await import('./capacitor');
    return createCapacitorPlatform();
  }
  const { createWebPlatform } = await import('./web');
  return createWebPlatform();
}
```

- `@capacitor/core`는 웹에서도 동작하는 작은 패키지라 1단계부터 의존성에 넣어도 된다. 1단계에 Capacitor를 아직 넣지 않았다면 `isNativePlatform()` 대신 `false`를 쓰고 2단계에서 바꾼다.
- Capacitor 구현은 동적 import로 나눠 웹 번들에 플러그인 코드가 들어가지 않게 한다.
- `createPlatform()`은 LC 2장 부트 전에 한 번 부르고, 결과를 `PlatformProvider`로 내려 준다. 리스너 등록·알림 채널 만들기는 `platform.init()`(LC 2장 6단계)에서 한다.

---

## 3. TypeScript 인터페이스 초안

```ts
// src/platform/types.ts (초안)

export type Unsubscribe = () => void;
export type PlatformKind = 'web' | 'android';

/** 모든 포트를 묶은 최상위 객체. 화면은 usePlatform()으로 받는다. */
export interface Platform {
  readonly kind: PlatformKind;
  /** LC 2장 6단계. 리스너 등록, 알림 채널 만들기. 실패해도 reject하지 않는다. */
  init(): Promise<void>;

  backButton: BackButtonPort;
  appState: AppStatePort;
  notifications: NotificationPort;
  haptics: HapticsPort;
  sound: SoundPort;
  wakeLock: WakeLockPort;
  files: FilePort;
  storage: StoragePersistencePort;
  appInfo: AppInfoPort;
  systemUi: SystemUiPort;
}

// ---------------------------------------------------------------------------
// 3.1 뒤로 가기 (IA 2.4절)

/** 'handled'를 돌려주면 다음 핸들러로 넘기지 않는다. */
export type BackHandler = () => 'handled' | 'pass';

export interface BackButtonPort {
  /** 하드웨어 뒤로 버튼(Android)을 구독한다. 나중에 등록한 핸들러가 먼저 불린다(스택). */
  onBack(handler: BackHandler): Unsubscribe;
  /** 앱을 종료한다. 홈에서 뒤로 눌렀을 때만 쓴다. */
  exitApp(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 앱 상태 (LC 6장). 기능 목록에는 없지만 AN-1과 복귀 처리가 기대므로 함께 정의한다.

export interface AppStatePort {
  onForeground(cb: () => void): Unsubscribe;
  onBackground(cb: () => void): Unsubscribe;
}

// ---------------------------------------------------------------------------
// 3.2 로컬 알림 (T6 AN-1~8)

export type NotificationPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface ScheduleNotificationInput {
  /** 정수. 같은 id로 다시 예약하면 기존 예약을 바꾼다(AN-2). */
  id: number;
  at: Date;
  title: string;
  body: string;
  channelId: 'rest-timer';
  /** 알림을 눌렀을 때 이동할 앱 내부 경로. 예: '/workout' (AN-6) */
  route?: string;
}

export interface NotificationPort {
  permissionState(): Promise<NotificationPermission>;
  /** 시스템 권한 창을 띄운다. 'unsupported'면 창 없이 'unsupported'. */
  requestPermission(): Promise<NotificationPermission>;
  /** 권한이 'granted'가 아니면 아무 일도 하지 않고 false. */
  schedule(input: ScheduleNotificationInput): Promise<boolean>;
  /** 없으면 아무 일도 하지 않는다. */
  cancel(id: number): Promise<void>;
  /** 알림을 눌러 앱이 열리거나 돌아왔을 때. 콜드 스타트 탭도 init() 후 한 번 전달한다. */
  onTap(cb: (route: string | undefined) => void): Unsubscribe;
}

// ---------------------------------------------------------------------------
// 3.3 진동·알림음 (T6 AN-9, 웹 타이머)

export interface HapticsPort {
  /** 진동. 지원하지 않거나 기기가 무음이면 아무 일도 하지 않는다. */
  vibrate(durationMs: number): Promise<void>;
  /** 짧은 촉각 피드백(세트 완료 등 선택 사용). */
  impact(style: 'light' | 'medium' | 'heavy'): Promise<void>;
}

export interface SoundPort {
  /** 짧은 알림음 1회. 사용자 제스처 전이라 재생이 막히면 조용히 넘어간다. */
  playAlert(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 3.4 화면 꺼짐 방지 (E-15, T6 7장)

export interface WakeLockPort {
  isSupported(): boolean;
  /** 화면이 꺼지지 않게 한다. 이미 켜져 있으면 아무 일도 하지 않는다. */
  keepAwake(): Promise<void>;
  /** 해제. 켜져 있지 않으면 아무 일도 하지 않는다. */
  allowSleep(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 3.5 파일 저장·공유 (T9 4장의 FilePort와 같음)

export interface ExportFileInput {
  fileName: string;                          // T9 2.4절 규칙
  mimeType: 'application/json' | 'text/csv';
  content: string;                           // UTF-8. CSV는 BOM 포함
}

export type ExportResult = 'saved' | 'shared' | 'cancelled';

export interface FilePort {
  exportFile(input: ExportFileInput): Promise<ExportResult>;
  /** 취소하면 null */
  pickImportFile(): Promise<File | null>;
}

// ---------------------------------------------------------------------------
// 3.6 저장소 보존 (T9 5.4절)

/** 'app-storage': Android 앱. 브라우저 보존 개념 대신 앱 저장 공간 문구를 쓴다. */
export type PersistenceStatus = 'persisted' | 'not-persisted' | 'unsupported' | 'app-storage';

export interface StoragePersistencePort {
  status(): Promise<PersistenceStatus>;
  /** navigator.storage.persist() 1회. 허용되면 true. 지원하지 않으면 false. */
  requestPersist(): Promise<boolean>;
  /** 사용량. 지원하지 않으면 null(T9 5.1절 #11 줄 숨김). */
  estimate(): Promise<{ usageBytes: number; quotaBytes: number } | null>;
}

// ---------------------------------------------------------------------------
// 3.7 앱 정보 (T9 5.1절 #12)

export interface AppInfo {
  version: string;   // 예: '0.1.0'
  build: string;     // 웹: 커밋 해시 앞 7자리, Android: versionCode
  platform: PlatformKind;
}

export interface AppInfoPort {
  get(): Promise<AppInfo>;
}

// ---------------------------------------------------------------------------
// 3.8 상태 바·안전 영역·스플래시

export interface SafeAreaInsets { top: number; right: number; bottom: number; left: number } // CSS px

export interface SystemUiPort {
  /** 'light' = 밝은 배경 + 어두운 아이콘 */
  setStatusBarStyle(style: 'light' | 'dark'): Promise<void>;
  /** CSS 변수 --fp-safe-top 등에 쓸 값. 기본은 env(safe-area-inset-*)와 같다. */
  getSafeAreaInsets(): Promise<SafeAreaInsets>;
  /** 부트가 끝나면 네이티브 스플래시를 숨긴다(LC 2.1절). */
  hideSplash(): Promise<void>;
}
```

### 3.9 도메인 조합: `RestTimerNotifier` (T6 4.4.4절)

T6의 `RestTimerNotifier` 인터페이스는 그대로 두고, 구현을 위 포트 조합으로 만든다.

```ts
// src/domain/platform/restTimerNotifier.ts (초안)
export const REST_TIMER_NOTIFICATION_ID = 1001;

export function createRestTimerNotifier(p: Platform, prefs: NoticePrefs): RestTimerNotifier {
  return {
    schedule: (endsAt, content) =>
      p.notifications.schedule({
        id: REST_TIMER_NOTIFICATION_ID, at: endsAt, channelId: 'rest-timer', route: '/workout', ...content,
      }).then(() => undefined),
    cancel: () => p.notifications.cancel(REST_TIMER_NOTIFICATION_ID),
    alertInApp: async () => { await Promise.all([p.haptics.vibrate(500), p.sound.playAlert()]); },
    permissionState: () => p.notifications.permissionState(),
    requestPermission: async () => ((await p.notifications.requestPermission()) === 'granted' ? 'granted' : 'denied'),
  };
}
```

- 권한을 "처음 휴식 타이머 시작 때 1회만" 묻는 규칙과 거부 안내 1회 규칙은 이 조합 계층이 아니라 4장 흐름(`ensureRestNotificationPermission()`)이 맡는다.
- `NoticePrefs`는 4.3절의 `localStorage` 키를 읽고 쓰는 작은 객체다(테스트에서 메모리 구현으로 바꾼다).

---

## 4. 메서드별 구현 표

표기: **1단계** = 웹 MVP(사전조사 5장 1단계), **2단계** = PWA → Android 패키징(사전조사 5장 2단계). `†` = **(기준 시점 2026-10, 도입 전 확인 필요)**.

### 4.1 `backButton` — 뒤로 가기 (IA 2.4절)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `onBack(handler)` | 하드웨어 뒤로 버튼 개념이 없다. 구독만 받고 호출하지 않는다. 브라우저 뒤로는 React Router(`popstate`)가, ESC는 오버레이 컴포넌트가 처리한다(IA 2.4절) | `@capacitor/app` `App.addListener('backButton', ...)` †. 핸들러 스택을 위에서부터 부르고, 모두 `'pass'`면 IA 2.4절 기본 규칙(뒤로 이동 / 탭 루트 → 홈 / 홈 → `exitApp`)을 실행한다 | no-op (구독 해제 함수만 반환) | 웹 1단계(no-op) / Android 2단계 |
| `exitApp()` | 웹 페이지는 스스로 닫을 수 없다. 아무 일도 하지 않는다 | `@capacitor/app` `App.exitApp()` † | no-op | 2단계 |

- 핸들러 등록 순서: 다이얼로그 → 바텀시트 → 선택 모드(S-02) → 폼 이탈 확인(`useBlocker`) 순으로 위에 쌓인다. 열린 오버레이가 `onBack`을 등록하고 닫힐 때 해제한다. 그래서 "가장 위 오버레이부터 닫는다"(IA 2.4절)가 자동으로 지켜진다.
- 리스너를 등록하면 Capacitor 기본 동작(WebView 뒤로 가기)이 꺼진다는 점을 전제로 한다 †.

### 4.2 `appState` — 포그라운드·백그라운드 (LC 6장)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `onForeground(cb)` | `visibilitychange`에서 `visible`, `pageshow`(`persisted=true`). 500ms 안 중복 무시(LC 6.1절) | `@capacitor/app` `appStateChange`의 `isActive=true` †. WebView의 `visibilitychange`도 함께 올 수 있으므로 같은 500ms 중복 제거를 쓴다 | 이벤트가 없으면 호출되지 않는다(복귀 재계산은 화면을 열 때 다시 함) | 웹 1단계 / Android 2단계 |
| `onBackground(cb)` | `visibilitychange`에서 `hidden` | `appStateChange`의 `isActive=false` † | 위와 같음 | 웹 1단계 / Android 2단계 |

### 4.3 `notifications` — 로컬 알림 (T6 AN-1~8)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `permissionState()` | 항상 `'unsupported'`(T6 4.4.4절 웹: MVP는 백그라운드 탭 알림을 보내지 않음) | `@capacitor/local-notifications` `LocalNotifications.checkPermissions()`의 `display` 값 †. `'prompt-with-rationale'`은 `'prompt'`로 바꾼다 | `'unsupported'` | 웹 1단계(고정값) / Android 2단계 |
| `requestPermission()` | 창 없이 `'unsupported'` | `LocalNotifications.requestPermissions()` †. Android 13 이상 `POST_NOTIFICATIONS` 런타임 권한 창. 12 이하는 바로 `'granted'` | `'unsupported'` | 2단계 |
| `schedule(input)` | 아무 일도 하지 않고 `false` | `LocalNotifications.schedule({ notifications: [{ id, title, body, channelId, schedule: { at, allowWhileIdle: true }, extra: { route } }] })` †(AN-7). 같은 `id`가 있으면 먼저 `cancel` 후 예약 | `false`. 앱 안 표시만(4장 흐름 5.3절) | 2단계 |
| `cancel(id)` | no-op | `LocalNotifications.cancel({ notifications: [{ id }] })` † | no-op | 2단계 |
| `onTap(cb)` | 구독만 받고 호출하지 않는다 | `LocalNotifications.addListener('localNotificationActionPerformed', e => cb(e.notification.extra?.route))` †. 콜드 스타트 시 이벤트가 리스너 등록 전에 오는지 확인 필요(9장) | no-op | 2단계 |
| (`init()` 안) 채널 만들기 | 없음 | `LocalNotifications.createChannel({ id: 'rest-timer', name: '휴식 타이머', importance: 4, sound, vibration: true })` †(AN-5). 실패는 콘솔 기록만(LC 2.3절) | — | 2단계 |

- 웹 백그라운드 탭 알림(Notification API + Service Worker)은 E-15 후속 검토다. 도입하면 웹 구현의 `permissionState()`가 `Notification.permission`을 돌려주게 바꾸고, 인터페이스는 바꾸지 않는다.
- Android 12 이상 정확한 알람(`SCHEDULE_EXACT_ALARM`) 처리는 T6 AN-7을 따른다 †.

### 4.4 `haptics`·`sound` — 진동·알림음 (T6 AN-9)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `haptics.vibrate(ms)` | `navigator.vibrate?.(ms)`. iOS Safari·PC 브라우저 등은 API가 없거나 무시한다 † | `@capacitor/haptics` `Haptics.vibrate({ duration: ms })` † | no-op. 화면 표시·소리는 그대로(IA 5.6절: 종료 알림은 화면 표시도 함께) | 웹 1단계 / Android 2단계 |
| `haptics.impact(style)` | `navigator.vibrate?.(10 / 20 / 30)` 근사 | `Haptics.impact({ style: ImpactStyle.Light / Medium / Heavy })` † | no-op | 웹 1단계 / Android 2단계 |
| `sound.playAlert()` | Web Audio(`AudioContext`)로 0.3초 짧은 비프. 첫 사용자 제스처(세트 완료 탭) 때 `AudioContext.resume()`을 해 둔다. 자동 재생 정책으로 막히면 조용히 넘어간다 † | 웹 구현을 그대로 쓴다(WebView에서 Web Audio 동작 †). 기기 무음 모드에서도 미디어 볼륨으로 날 수 있으므로 2단계 실기기에서 확인하고, 문제면 진동만 남긴다 | no-op | 1단계 (Android도 같은 코드) |

### 4.5 `wakeLock` — 화면 꺼짐 방지 (E-15)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `isSupported()` | `'wakeLock' in navigator` | 항상 `true` | — | 웹 1단계 / Android 2단계 |
| `keepAwake()` | Screen Wake Lock API `navigator.wakeLock.request('screen')` †. 탭이 숨겨지면 브라우저가 해제하므로 `onForeground` 때 켜 둔 상태였으면 다시 요청한다 | 커뮤니티 플러그인 `@capacitor-community/keep-awake` `KeepAwake.keepAwake()` † (공식 플러그인 없음, 유지 상태 확인 필요) | no-op. 화면이 꺼지면 OS 기본 동작대로. 타이머는 `restTimerEndsAt` 기준이라 정확도에 영향 없음 | 웹 1단계 / Android 2단계 |
| `allowSleep()` | 보관한 `WakeLockSentinel.release()` | `KeepAwake.allowSleep()` † | no-op | 웹 1단계 / Android 2단계 |

- **언제 켜는가는 이 문서가 정하지 않는다.** 세션 중 기본으로 켤지, 설정으로 둘지는 T6 7장·E-15 결정에 따른다. 결정 전에는 포트만 구현하고 화면에서 부르지 않는다.
- 켠다면 S-08 진입 시 `keepAwake()`, 이탈·세션 종료 시 `allowSleep()`로 짝을 맞춘다(화면 컴포넌트 `useEffect` 정리 함수).

### 4.6 `files` — 파일 저장·공유 (T9 4장)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `exportFile(input)` | Blob → `URL.createObjectURL` → `<a download>` 클릭 → `revokeObjectURL`. 바로 `'saved'`(T9 4.3절) | `@capacitor/filesystem` `Filesystem.writeFile({ directory: Directory.Cache, ... })` → `@capacitor/share` `Share.share({ files: [uri] })` †. 시트 닫기 → `'cancelled'`(T9 4.2절) | Android에서 공유가 지원되지 않으면(`Share.canShare()`가 `false` †) 웹 방식 다운로드로 대체하고 `'saved'` | 웹 1단계 / Android 2단계 |
| `pickImportFile()` | `<input type="file" accept=".json,application/json">`. 취소 시 `null` | 웹과 같은 `<input type="file">`, `accept` 지정 안 함(T9 4.2절) | — | 웹 1단계 / Android 2단계(웹 코드 재사용) |

- `<input type="file">` 취소 감지는 `cancel` 이벤트를 쓰고, 지원하지 않는 브라우저는 다음 `focus` 때 파일이 없으면 `null`로 본다 †.
- 사용자 제스처 없이 저장하면 막힐 수 있으므로 `exportFile`은 버튼 클릭 처리 안에서 부른다(LC 9장).

### 4.7 `storage` — 저장소 보존 (T9 5.4절)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `status()` | `navigator.storage.persisted()` → `'persisted'` / `'not-persisted'` | 항상 `'app-storage'`(T9 5.4절 "Android 앱" 행) | API 없으면 `'unsupported'` | 웹 1단계 / Android 2단계 |
| `requestPersist()` | `navigator.storage.persist()` †(브라우저별로 묻거나 자동 판단) | 웹과 같은 호출을 한 번 한다(WebView에서 효과는 확인 안 됨, R-1 †). 화면 문구에는 쓰지 않는다 | `false` | 1단계 |
| `estimate()` | `navigator.storage.estimate()`의 `usage`·`quota` | 웹과 같음 † | `null`(T9 5.1절 #11 줄 숨김) | 1단계 |

- "설치당 1회 자동 요청"(`fp.persistRequestedAt`)은 도메인 함수 `requestPersistOnce()`(T9 5.4절, LC 2장 5단계)가 맡고, 포트는 1회성 여부를 모른다.

### 4.8 `appInfo` — 앱 버전 (T9 5.1절 #12)

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `get()` | Vite `define`으로 넣은 빌드 상수(`__APP_VERSION__` = `package.json` `version`, `__APP_BUILD__` = 커밋 해시) | `@capacitor/app` `App.getInfo()`의 `version`(versionName)·`build`(versionCode) † | 플러그인 호출이 실패하면 웹 빌드 상수 | 1단계 / Android 2단계 |

- 백업 파일의 `appVersion`(T9 2.2절)도 이 값을 쓴다. 웹·Android 버전이 어긋나지 않도록 Android `versionName`은 `package.json` `version`에서 만든다(2단계 빌드 스크립트).

### 4.9 `systemUi` — 상태 바·안전 영역·스플래시

| 메서드 | 웹 구현 | Capacitor 구현 (플러그인) | 미지원 시 대체 동작 | 단계 |
| --- | --- | --- | --- | --- |
| `setStatusBarStyle(style)` | `<meta name="theme-color">` 값을 바꾼다(PWA 설치·모바일 브라우저 주소창 색). 아이콘 색은 바꿀 수 없다 | `@capacitor/status-bar` `StatusBar.setStyle({ style: Style.Light / Style.Dark })` †, 필요하면 `setBackgroundColor` | no-op | 웹 1단계 / Android 2단계 |
| `getSafeAreaInsets()` | CSS `env(safe-area-inset-*)`를 숨은 요소의 계산된 스타일로 읽는다. `index.html` `viewport`에 `viewport-fit=cover` | 기본은 웹과 같다. Android 15(targetSdk 35) 이상 edge-to-edge 강제 환경에서 WebView의 `env()` 값이 0으로 나오는 사례가 있어, 그 경우 커뮤니티 안전 영역 플러그인 또는 Capacitor 설정(`StatusBar.setOverlaysWebView` 등)으로 보완한다 † | 모두 0 | 웹 1단계 / Android 2단계 |
| `hideSplash()` | no-op(웹 스플래시는 `BootGate`가 그림, LC 3장) | `@capacitor/splash-screen` `SplashScreen.hide()` †. `capacitor.config`에서 `launchAutoHide: false` † | no-op | 2단계 |

- `setStatusBarStyle(style)`의 인자는 T9 5.5절 **적용 테마**다. 부르는 곳은 T9 `themeController` 한 곳(첫 렌더 후, 테마 선택 변경, 시스템 테마 변경)이다. 웹은 `<meta name="theme-color">`를 `--background` HEX(`#FFFFFF` / `#09090B`)로 바꾸고, Capacitor는 상태 바 스타일·배경색과 내비게이션 바 아이콘 색을 함께 맞춘다. 색 표와 스플래시 규칙은 T9 5.5.5절 †.
- 레이아웃은 `getSafeAreaInsets()`보다 **CSS 변수 우선**이다. `PlatformProvider`가 시작 때와 화면 회전 때 값을 `--fp-safe-top/right/bottom/left`로 `:root`에 넣고, 헤더·하단 탭 바·`ActiveSessionBar`·바텀시트는 이 변수로 여백을 준다. 기본값은 `env(safe-area-inset-*, 0px)`라 웹은 추가 작업이 거의 없다.

### 4.10 단계별 요약

| 포트 | 1단계 (웹 MVP) | 2단계 (Android) |
| --- | --- | --- |
| `backButton` | no-op | 구현 (IA 2.4절 전체) |
| `appState` | `visibilitychange`·`pageshow` | `appStateChange` |
| `notifications` | `'unsupported'` 고정 | 구현 (AN-1~8) |
| `haptics` | `navigator.vibrate` | `@capacitor/haptics` |
| `sound` | Web Audio | 웹 코드 재사용 |
| `wakeLock` | Screen Wake Lock (호출 시점 미정) | keep-awake 플러그인 |
| `files` | 다운로드 | Filesystem + Share |
| `storage` | `navigator.storage` | `'app-storage'` 고정 + 웹 호출 재사용 |
| `appInfo` | 빌드 상수 | `App.getInfo()` |
| `systemUi` | theme-color, `env()` | StatusBar, SplashScreen, 안전 영역 보완 |

---

## 5. 알림 권한 요청 흐름 (T6 AN-8 상세)

### 5.1 규칙

| # | 규칙 |
| --- | --- |
| NP-1 | 권한은 **앱 시작 때 묻지 않는다.** 처음으로 휴식 타이머가 시작될 때(세트 완료 → 타이머 시작) 한 번만 묻는다(AN-8). 사용자가 알림이 왜 필요한지 알 수 있는 순간이다. |
| NP-2 | 묻기 전 `permissionState()`를 확인한다. `'granted'`면 묻지 않는다. `'unsupported'`(웹)이면 묻지도, 안내하지도 않는다. `'denied'`면 시스템 창이 뜨지 않으므로 묻지 않는다. |
| NP-3 | `'prompt'`일 때만 `requestPermission()`을 부른다. 부르기 전에 `fp.notiPermissionAskedAt`을 기록해, 결과와 관계없이 앱이 다시 자동으로 묻지 않게 한다. |
| NP-4 | 권한 창은 **타이머 시작을 막지 않는다.** 타이머는 먼저 시작하고(DB에 `restTimerEndsAt` 저장), 권한 요청은 그 뒤 비동기로 한다. |
| NP-5 | 결과가 `'denied'`면(바로 거부했거나 이미 거부 상태) **화면 안 표시로 대체**한다: 휴식 종료는 S-09 시트·S-08 헤더 "휴식 끝"·`ActiveSessionBar`·토스트와 앱 안 소리·진동(`alertInApp`)으로만 알린다. 백그라운드 전환 때 `schedule()`은 `false`를 돌려주고 아무 일도 하지 않는다. |
| NP-6 | 거부 안내 토스트는 설치당 **1회**만 보인다(`fp.notiDeniedNoticeShownAt`). 이미 거부된 상태로 처음 타이머를 시작한 경우도 같다. |
| NP-7 | 사용자가 OS 설정에서 알림을 켜면 다음 `onForeground` 때 `permissionState()`가 `'granted'`가 되고, 그 뒤부터 백그라운드 예약이 동작한다. 앱이 OS 설정 화면으로 보내지는 않는다(MVP). |
| NP-8 | S-09 시트에는 권한이 `'denied'`인 동안 회색 안내 한 줄을 둔다(5.2절 #6). `'granted'`·`'unsupported'`·`'prompt'`이면 줄을 보이지 않는다. |

### 5.2 화면 — S-09 휴식 타이머, 알림 권한 거부 상태 (Android)

```text
+======================================+
| 휴식                         [ X ]   |
|                                      |
|               01:12                  |
|          /// 진행 링 ///             |
|                                      |
|   [ -15초 ]   [ 건너뛰기 ]  [ +15초 ]|
|                                      |
| 다음: 벤치프레스 3세트               |
| 알림 꺼짐: 앱 안에서만 알려 드려요 #6|
+======================================+
<< 알림이 꺼져 있어 앱 밖에서는 휴식 종료를 알려 드릴 수 없어요 >>
```

| # | 요소 | 동작·규칙 |
| --- | --- | --- |
| 6 | 알림 꺼짐 안내 | 보조 텍스트(muted), 누르지 않는다. NP-8 조건일 때만 보인다. 나머지 요소는 T6 3.2절과 같다 |
| 토스트 | 거부 안내 | 정보 토스트(IA 3.5절), 설치당 1회(NP-6). 문구는 T6 AN-8과 같다 |

### 5.3 처리 순서

```mermaid
sequenceDiagram
    participant WS as 세션 서비스 (세트 완료)
    participant Perm as ensureRestNotificationPermission()
    participant Noti as platform.notifications
    participant Prefs as localStorage
    participant UI as 화면 (토스트·S-09)

    WS->>WS: restTimerEndsAt 저장, 타이머 시작 (NP-4)
    WS->>Perm: 실행 (기다리지 않음)
    Perm->>Noti: permissionState()
    alt granted 또는 unsupported
        Noti-->>Perm: 끝 (안내 없음)
    else prompt 이고 아직 묻지 않음
        Perm->>Prefs: fp.notiPermissionAskedAt 기록
        Perm->>Noti: requestPermission()
        Noti-->>Perm: granted / denied
    else denied
        Noti-->>Perm: denied
    end
    opt 결과 denied 이고 안내 기록 없음
        Perm->>Prefs: fp.notiDeniedNoticeShownAt 기록
        Perm->>UI: 정보 토스트 1회 (NP-6)
    end
    Note over UI: denied 동안 S-09 #6 표시,<br/>백그라운드 예약 없음 (NP-5)
```

### 5.4 저장 키

| 키 | 위치 | 값 | 용도 |
| --- | --- | --- | --- |
| `fp.notiPermissionAskedAt` | `localStorage` (기기 로컬, 백업 제외) | UTC ISO 문자열 | 자동 요청 1회 제한(NP-3) |
| `fp.notiDeniedNoticeShownAt` | `localStorage` | UTC ISO 문자열 | 거부 안내 1회 제한(NP-6) |

- T9 5.2절 `fp.lastBackupAt`과 같은 이유로 Settings 엔티티가 아니라 기기 로컬에 둔다.

---

## 6. 시작·복귀 때 Platform 호출 (LC와의 연결)

| 시점 | 호출 | LC 위치 |
| --- | --- | --- |
| 부트 전 | `createPlatform()` | 2.5절 |
| 5단계 | `requestPersistOnce()` → `platform.storage.requestPersist()` | 2.2절 |
| 6단계 | `platform.init()`: 알림 채널, 뒤로 가기 기본 핸들러, `appState` 리스너, `notifications.onTap` | 2.2절 |
| 첫 렌더 후 | `platform.systemUi.hideSplash()`, `setStatusBarStyle()` | 2.1절 |
| 복귀 | `appState.onForeground` → LC 6.2절 표, `notifications.cancel(REST_TIMER_NOTIFICATION_ID)`, (켜 둔 상태면) `wakeLock.keepAwake()` 다시 요청 | 6장 |
| 백그라운드 | `appState.onBackground` → 휴식 타이머가 돌면 `RestTimerNotifier.schedule()` | 6.2절 |

---

## 7. 기존 명세와의 연결

이 문서를 만들면서 아래 위치에 이 문서로 가는 링크를 달았다.

| 문서 | 위치 | 연결한 내용 |
| --- | --- | --- |
| IA | 2.4절 뒤로 가기 규칙 | 4.1절 `backButton` |
| T6 | 3.2절 S-09 종료 안내, 4.4.4절 `RestTimerNotifier`·AN-8·웹 | 3.9절, 4.3·4.4절, 5장 권한 흐름 |
| T6 | 7장 화면 꺼짐 방지 | 4.5절 `wakeLock` |
| T9 | 4.1절 플랫폼 포트 | 3장 `FilePort`, 4.6절 |
| T9 | 5.4절 저장소 보존 안내 | 4.7절 `storage` |
| 명세 인덱스 | 보완 설계 문서 표, 5장 E-15 | 이 문서 |

---

## 8. 테스트: 가짜(fake) 구현 규칙

도메인·화면 테스트(Vitest)는 실제 웹·Capacitor 구현 대신 `src/platform/fake`의 가짜 구현을 쓴다.

### 8.1 규칙

| # | 규칙 |
| --- | --- |
| FK-1 | `createFakePlatform(options?)`는 `Platform` 인터페이스를 **빠짐없이** 구현한다(`satisfies Platform`로 타입 검사). 인터페이스에 메서드를 추가하면 가짜도 함께 고친다. |
| FK-2 | 가짜는 **호출을 기록**하고(`calls` 배열, 포트별 상태) 실제 부수효과(타이머, DOM, 파일, 진동)를 만들지 않는다. |
| FK-3 | 결과값은 **옵션으로 정한다.** 예: `notificationPermission: 'prompt'`, `requestPermissionResult: 'denied'`, `exportResult: 'cancelled'`, `persistence: 'not-persisted'`, `wakeLockSupported: false`. 기본값은 "모두 지원·허용" 상태다. |
| FK-4 | 이벤트는 **테스트가 직접 발생시킨다**: `fake.appState.emitForeground()`, `emitBackground()`, `fake.backButton.press()`(스택 순서대로 핸들러 실행 후 기본 동작 기록), `fake.notifications.emitTap('/workout')`. |
| FK-5 | 시간은 가짜가 다루지 않는다. 예약 시각은 `scheduled` 목록에 `Date`로 남기기만 하고, "시각이 되면 울림"은 검증하지 않는다. 시간 경과는 `vi.useFakeTimers()`로 도메인 코드 쪽에서 다룬다. |
| FK-6 | 실패 경로는 `failOn: ['notifications.schedule', ...]` 옵션으로 해당 메서드가 reject하게 만든다. 도메인 코드가 P-3을 지키는지(앱이 멈추지 않는지) 확인하는 데 쓴다. |
| FK-7 | 테스트마다 새 가짜를 만든다. 모듈 전역 싱글턴을 쓰지 않는다. 화면 테스트는 `<PlatformProvider value={fake}>`로 감싼다. |
| FK-8 | 웹 구현은 jsdom에서 가능한 범위만 별도 단위 테스트한다(예: `navigator.storage` 없을 때 `'unsupported'`). Capacitor 구현은 단위 테스트하지 않고 2단계 실기기 점검표로 확인한다. |

### 8.2 예시

```ts
// src/platform/fake/index.ts (초안, 일부)
export interface FakePlatform extends Platform {
  appState: AppStatePort & { emitForeground(): void; emitBackground(): void };
  backButton: BackButtonPort & { press(): void; exited: boolean };
  notifications: NotificationPort & {
    scheduled: ScheduleNotificationInput[];
    requested: number;                 // requestPermission() 호출 횟수
    emitTap(route?: string): void;
  };
  haptics: HapticsPort & { vibrations: number[] };
  sound: SoundPort & { played: number };
  wakeLock: WakeLockPort & { awake: boolean };
  files: FilePort & { exported: ExportFileInput[] };
}

export function createFakePlatform(options?: FakePlatformOptions): FakePlatform;
```

```ts
// 사용 예: 권한 거부 시 안내 1회 (5장 NP-6)
it('거부되면 토스트를 한 번만 보이고 다시 묻지 않는다', async () => {
  const fake = createFakePlatform({ notificationPermission: 'prompt', requestPermissionResult: 'denied' });
  const prefs = createMemoryNoticePrefs();
  const notify = vi.fn();

  await ensureRestNotificationPermission(fake, prefs, notify);
  await ensureRestNotificationPermission(fake, prefs, notify);

  expect(fake.notifications.requested).toBe(1);
  expect(notify).toHaveBeenCalledTimes(1);
});

// 사용 예: 백그라운드 전환 시 예약 (T6 AN-1)
it('휴식 중 백그라운드로 가면 종료 시각에 1건 예약한다', async () => {
  const fake = createFakePlatform({ notificationPermission: 'granted' });
  // ... 세션·타이머 준비 후
  fake.appState.emitBackground();
  await flushPromises();
  expect(fake.notifications.scheduled).toEqual([
    expect.objectContaining({ id: REST_TIMER_NOTIFICATION_ID, at: endsAt }),
  ]);
});
```

---

## 9. 확인 필요 항목 (기준 시점 2026-10, 도입 전 확인 필요)

| 항목 | 관련 절 | 확인 방법 |
| --- | --- | --- |
| `@capacitor/app`의 `backButton`·`appStateChange`·`exitApp`·`getInfo` 이름과 리스너 등록 시 기본 뒤로 동작 해제 여부 | 4.1, 4.2, 4.8 | 2단계 도입 시 사용할 Capacitor 메이저 버전의 공식 문서 |
| `@capacitor/local-notifications`의 `checkPermissions`/`requestPermissions` 반환 값, `createChannel` 옵션, `allowWhileIdle`, 정확 알람 처리, 콜드 스타트 시 `localNotificationActionPerformed` 전달 시점 | 4.3 | 공식 문서, Android 13·14·15 실기기 |
| `@capacitor/haptics` `vibrate`·`impact` 옵션 | 4.4 | 공식 문서 |
| WebView에서 Web Audio 재생과 무음 모드 동작 | 4.4 | 실기기 |
| 화면 꺼짐 방지 커뮤니티 플러그인(`@capacitor-community/keep-awake`)의 유지 상태·지원 Capacitor 버전, 웹 Screen Wake Lock 브라우저 지원 | 4.5 | npm·GitHub 저장소, 브라우저 호환표 |
| `@capacitor/filesystem`·`@capacitor/share`의 `files` 옵션, `canShare`, 취소 오류 형태 | 4.6 | 공식 문서(T9 4.2절과 함께) |
| WebView에서 `navigator.storage.persist()`·`estimate()` 효과 | 4.7 | 실기기(R-1) |
| `@capacitor/status-bar`·`@capacitor/splash-screen` API, Android 15 edge-to-edge와 `env(safe-area-inset-*)` 값 | 4.9 | 공식 문서, Android 15 실기기 |
| `<input type="file">` `cancel` 이벤트 지원 | 4.6 | 브라우저 호환표 |
