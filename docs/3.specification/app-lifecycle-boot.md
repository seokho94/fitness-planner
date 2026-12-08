# 부트스트랩·스플래시·DB 장애 화면·포그라운드 복귀

- 작업: FP-55 (상위: FP-37 프로젝트 기반 구축)
- 설계 기준: [앱 시작 순서·로컬 DB 수명주기·장애 처리](../1.architectur/mvp-design/app-lifecycle.md) (이하 **LC**) 2~6장, 8장
- 작성일: 2026-12-08

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/bootstrap.ts` | `bootstrap(emit, deps)`: LC 2장 1~6단계 순서와 실패 분류. `FatalReason`, `BootWarning`, `BootEvent`, `toFatalReason()`(4.1절 표), `OPEN_TIMEOUT_MS`·`INIT_TIMEOUT_MS`(10초) |
| `src/app/runtime.ts` | `createAppRuntime(platform, options)`: DB, `DexieSettingsRepository`, 포그라운드 복귀 처리, `boot`, 부트 밖 이벤트 구독(`subscribe`)을 한 번 만든다 |
| `src/app/boot/BootGate.tsx` | 라우터 바깥에서 상태에 따라 스플래시·장애 화면·라우터 중 하나를 그린다 |
| `src/app/boot/bootState.ts` | LC 2.4절 상태 머신(`bootReducer`) |
| `src/app/boot/SplashScreen.tsx` | 스플래시(LC 3장) |
| `src/app/boot/FaultScreens.tsx` | 화면 A·B(새 버전·응답 없음 변형)·C(공간 부족 변형)·D·D'·E |
| `src/app/boot/bootTexts.ts` | 스플래시·장애 화면 문구, 버튼 이름 |
| `src/app/lifecycle/foreground.ts` | `createForegroundLifecycle()`: 복귀 구독, 할 일 등록, DB 다시 열기, `withReconnect()` |
| `src/app/lifecycle/useForegroundTask.ts`, `foregroundContext.ts` | 화면이 복귀 때 할 일을 등록하는 훅 |
| `src/data/dexie/db.ts` | `subscribeLifecycle()`(blocked·versionchange·업그레이드 시작), `declaredVersion`, `storedVersion()` 추가 |
| `index.html` | JS 로드 전 정적 스플래시(로고·앱 이름 위치를 `BootGate` 스플래시와 맞춤) |

## 2. 부트 순서 (`bootstrap`)

| # | 단계 | 구현 |
| --- | --- | --- |
| 1 | DB 열기 | 전역 `indexedDB`가 없으면 바로 `IDB_UNAVAILABLE`. `versionchange` 구독을 열기 전에 등록하고 `db.open()`. 10초 안에 열리지도 실패하지도 않으면 `OPEN_TIMEOUT`(열기를 `close()`로 끊는다). `blocked`·업그레이드 시작 뒤에는 시간 제한을 멈춘다 |
| 2 | Settings | `settings.ensure()` → `onSettings`. 실패하면 `SETTINGS_FALLBACK` |
| 3 | 시드 | `deps.ensureSeed`가 있으면 실행. 실패하면 `SEED_FAILED` |
| 4 | 세션 복구 | `deps.recoverInProgressSession`이 있으면 실행. 실패하면 `SESSION_LOOKUP_FAILED` |
| 5 | 보존 요청 | `requestPersistOnce()`를 기다리지 않고 시작 |
| 6 | 플랫폼 | `platform.init()`을 기다리지 않고 시작, 포그라운드 복귀 구독 시작 |

- 2~4단계를 합쳐 10초가 넘으면 남은 단계를 기다리지 않고 `ready`를 보낸다.
- 2·3단계 오류가 `QuotaExceededError`(Dexie가 감싼 경우 포함)면 `STORAGE_FULL`을 더한다. 경고는 집합이라 두 단계가 모두 공간 부족이어도 한 번만 들어가고, `ready`는 부트마다 한 번이라 화면 E도 한 번만 보인다.
- 3·4단계는 소유 모듈이 `createAppRuntime(platform, { ensureSeed, recoverInProgressSession })`으로 등록한다. 이 작업에서는 등록하지 않았다.
- 다시 부트하면 이전 부트의 `versionchange` 구독을 끊고 새로 등록한다.

### 오류 분류 (`toFatalReason`)

오류와 `inner`·`cause` 체인의 이름으로 판단한다.

| 조건 | 결과 |
| --- | --- |
| `VersionError`, 또는 열린 뒤 `storedVersion() > declaredVersion` | `DB_TOO_NEW` |
| 이번 열기에서 업그레이드 함수가 시작됨, `UpgradeError`, `AbortError` | `UPGRADE_FAILED`. 체인에 공간 부족이 있으면 `UPGRADE_QUOTA` |
| `MissingAPIError`, `SecurityError`, `InvalidStateError` | `IDB_UNAVAILABLE` |
| 그 밖(`OpenFailedError`, `DatabaseClosedError`, `UnknownError` 등) | `OPEN_FAILED` |

## 3. BootGate

| 상태 | 그리는 것 | 버튼 |
| --- | --- | --- |
| `opening`, `initializing` | 스플래시. 1초 뒤 "불러오는 중..." | — |
| `upgrading` | 스플래시 "데이터를 새 버전에 맞추는 중..."(지연 없음) | — |
| `blocked` | 화면 D | `다시 시도` = 다시 불러오기 |
| `fatal` | 화면 A·B·C | A·B: `다시 시도` = 1단계부터. 새 버전: `새로고침`. 응답 없음: 웹은 다시 불러오기, Android는 1단계부터. C: `백업 내보내기`(Primary) + `다시 시도` = 다시 불러오기 |
| `storageWarning` | 화면 E | `백업 내보내기`, `계속 사용` → `ready` |
| `outdated` | 화면 D' | `새로고침` |
| `ready` | 라우터 | — |

- 장애 화면은 `role="alert"`이고 제목(`h1`)에 포커스를 둔다. 기술 정보는 콘솔에만 남긴다.
- `백업 내보내기`는 `onEmergencyExport`(화면 B·C, T19)·`onExport`(화면 E, T9)를 넘겨야 활성이다. 지금은 연결 전이라 비활성이다. 실패하면 "백업을 내보내지 못했어요" 토스트 뒤 비활성으로 바꾼다.
- 스플래시가 아닌 화면을 그리면 `onSplashDone`을 부른다. `App`은 여기서 `platform.systemUi.hideSplash()`를 부른다.
- 부트 이벤트는 현재 시도의 것만 반영한다. 다시 시도하거나 StrictMode로 효과가 다시 실행되면 이전 부트의 이벤트는 버린다.

## 4. 포그라운드 복귀

- `platform.appState.onForeground`를 6단계에서 한 번 구독한다(500ms 중복 무시는 웹 `appState` 포트가 한다).
- 복귀하면 ① `db.isOpen()`이 아니면 한 번 다시 연다. 실패하면 `fatal(OPEN_FAILED)`로 화면 B ② 등록된 할 일을 등록 순서대로 실행한다. 한 할 일이 실패해도 나머지는 실행한다.
- `versionchange`로 닫은 뒤(`markOutdated`)에는 다시 열지 않는다.
- 화면은 `useForegroundTask(task)`로 할 일을 등록한다. 휴식 타이머 재계산(S7)과 오늘 날짜 재계산은 각 작업에서 등록한다.
- `lifecycle.withReconnect(op)`: `DatabaseClosedError`면 한 번 다시 열고 한 번 다시 시도한다. Repository에는 아직 붙이지 않았다.

## 5. 정의서와 달라진 점

- `BootEvent`에 `initializing`(DB 열림)과 `outdated`(사용 중 versionchange)를 더했다. 2.4절 상태 머신을 그대로 따르려면 두 이벤트가 필요하다.
- Dexie 4는 `VersionError`가 나면 버전 없이 다시 열 수 있다. 그래서 오류 이름 외에 열린 뒤 저장된 버전(`backendDB().version / 10`)과 선언 버전도 비교한다.
- `FitnessDb`는 핸들러가 없어도 `versionchange`가 오면 연결을 닫는다(LC 5.4절 "모든 탭은 등록한다").
- 업그레이드 함수 시작은 `FitnessDb`가 각 버전의 `upgrade`를 감싸 알린다. 데이터 변환 없이 스키마만 바뀌는 버전은 `upgrading`을 보내지 않는다.
- Settings 상태(Zustand)는 아직 없어 `onSettings` 콜백만 두었다.

## 6. 테스트

| 파일 | 확인하는 것 |
| --- | --- |
| `src/app/bootstrap.test.ts` | 4.1절 오류 분류, AC-LC-1(순서·Settings 1건·보존 요청 1번), AC-LC-3, AC-LC-5(v1 데이터 그대로), AC-LC-12, 5.5절 versionchange·blocked(fake-indexeddb 실제 연결), 10초 열기 시간 제한·blocked 중 멈춤(가짜 타이머), 2~4단계 10초, 2~6단계 실패 후 `ready`, `STORAGE_FULL` 1번 |
| `src/app/boot/BootGate.test.tsx` | 정상 부트 → 홈·Settings 1건·스플래시 숨김, AC-LC-2, AC-LC-3 화면 A, 응답 없음 화면(가짜 타이머), 2단계 공간 부족 → 화면 E 1번 → `계속 사용` → 홈, AC-LC-9, 화면 D'·D 전이(실제 DB), 복귀 때 다시 열기 실패 → 화면 B, 상태별 화면과 버튼 |
| `src/app/boot/bootState.test.ts` | 상태 전이 |
| `src/app/lifecycle/foreground.test.ts` | 복귀 할 일 순서·실패 격리, 다시 열기 1회, 실패 시 화면 B 알림, outdated 뒤 다시 열지 않음, `withReconnect` |
| `src/app/lifecycle/useForegroundTask.test.tsx` | 최신 콜백 호출, 언마운트 후 해제 |

LC 8장 중 1단계에서 확인하지 않은 것: AC-LC-4(비상 내보내기, T19), AC-LC-8(시드 등록 후, T3), AC-LC-10·11(날짜·휴식 타이머 재계산, S7 등).

## 7. 남은 일

- 비상 내보내기(T19)와 일반 내보내기(T9)를 `BootGate`의 `onEmergencyExport`·`onExport`에 연결
- `ensureSeed`(T3)·`recoverInProgressSession`(T6)을 `createAppRuntime` 옵션으로 등록
- Settings Zustand 상태를 만들고 `onSettings`에 연결
- Repository 쓰기에 `withReconnect` 적용
- Android: 네이티브 스플래시 `launchAutoHide: false`, 앱 상태 포트(2단계)
