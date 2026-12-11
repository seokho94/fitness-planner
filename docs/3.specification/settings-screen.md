# S-16 설정·데이터 관리 화면 (설정 항목, 화면 테마 F-SE-01, 내보내기·가져오기 UI)

- 작업: FP-81 (상위: FP-43 데이터 내보내기·가져오기와 설정)
- 작성일: 2026-12-09
- 기준 문서: [데이터 내보내기·가져오기와 설정 명세](../2.feature/mvp-spec/data-io-settings.md)(T9) 3.8~3.10절, 5장, 7.3절, [공통 UI·IA](../1.architectur/mvp-design/ia-navigation.md) 5.5절, [앱 시작 순서](../1.architectur/mvp-design/app-lifecycle.md) 2.3절(Settings 메모리 기본값)
- 선행: [내보내기](./data-export.md)(FP-79), [가져오기](./data-import.md)(FP-80), [디자인 토큰·테마](./design-tokens-theme.md)(themeController)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/settings/SettingsPage.tsx` | `/settings` 화면. 운동 기록 → 화면 → 데이터 → 저장소 → 앱 정보 순서. 최대 폭 720px. 마지막 백업 표시와 5.3절 경고 |
| `src/app/pages/settings/RestTimerSetting.tsx` | 휴식 타이머 기본값 `DurationInput`(`DURATION_PRESETS.rest`, 10~600초, snap 15, clamp)과 프리셋 칩 60/90/120/180초. 1초 디바운스 자동 저장 |
| `src/app/pages/settings/ThemeSetting.tsx` | 화면 테마 세그먼트(시스템/라이트/다크)와 보조 문구. `useTheme().setPreference` |
| `src/app/pages/settings/ImportBackup.tsx` | 가져오기 버튼과 검증 중 시트, 미리보기 시트(3.10절 A), 덮어쓰기 확인(3.9절, B), 오류 시트(C~E) |
| `src/app/pages/settings/StorageSection.tsx` | 데이터 보존 상태 줄·안내 시트(5.4절), 사용량 줄. `platform.storage` 포트 |
| `src/app/pages/settings/AppInfoRow.tsx` | 앱 정보 줄(`appInfo` 버전)과 버전·빌드·오픈소스 라이선스·기본 운동 데이터 출처 시트 |
| `src/app/pages/settings/useBackupExport.ts` | JSON 내보내기 실행(이중 실행 방지, 결과 토스트, 실패 `[다시 시도]` 토스트). 화면·저장소 시트·확인 다이얼로그가 같이 쓴다 |
| `src/app/pages/settings/settingsTexts.ts` | 화면 문구, `로/으로` 조사 선택, 용량·파일명 표시 함수 |
| `src/state/dataManagementContext.ts`, `src/state/useDataManagement.ts` | 화면이 받는 `DataManagement`(Settings 저장소, 내보내기, 가져오기 준비·적용, 마지막 백업 시각, 기기 건수) |
| `src/data/deviceDataSummary.ts` | 살아 있는 완료 세션 수, 체성분 수, 진행 중 세션 여부(한 읽기 트랜잭션) |
| `src/domain/backup/lastBackup.ts` | `backupReminder()` 추가: 5.3절 경고 조건 |
| `src/app/runtime.ts`, `src/app/App.tsx` | `runtime.dataManagement`를 만들어 `DataManagementContext`로 내려 준다 |
| `src/app/testUtils.tsx` | `createTestDataManagement()`, `renderAt`의 `platform`·`dataManagement` 옵션 |

## 2. 핵심 동작

| 항목 | 구현 |
| --- | --- |
| 휴식 기본값 읽기 | `settings.get()`. 레코드가 없거나 읽기가 실패하면 메모리 기본값 90초(`DEFAULT_SETTINGS`)를 보인다(LC 2.3절 `SETTINGS_FALLBACK`) |
| 휴식 기본값 저장 | 마지막 변경 1초 뒤 `settings.update({ defaultRestSec })` 한 번. 성공 `<< 휴식 시간을 01:45로 바꿨어요 >>`. 실패하면 저장된 값으로 되돌리고 `notifySaveFailure`(일반 실패는 `저장하지 못했어요 [다시 시도]`, 용량 부족은 IA 5.5절 문구). 화면을 떠나면 기다리던 값을 바로 저장한다 |
| 다음 타이머에 반영 | 세트 완료 때 `setRepository`가 DB의 `defaultRestSec`을 읽으므로 따로 알릴 상태가 없다. 돌고 있는 `restTimerEndsAt`은 건드리지 않는다 |
| 화면 테마 | 누르면 `setPreference` → `fp.theme` 저장, `<html>` `dark` 토글, 상태 바. 저장이 실패하면(`false`) 이번 실행에만 적용하고 `<< 화면 테마를 저장하지 못했어요. 앱을 다시 열면 이전 테마로 보여요 >>`. 성공 토스트는 없다 |
| 마지막 백업 | `fp.lastBackupAt`을 `9월 24일 (목) 21:10` 형식으로. 없으면 `아직 백업하지 않았어요`. 내보내기에 성공하면 다시 읽는다 |
| 백업 권장 경고 | `backupReminder`: 살아 있는 완료 세션 또는 체성분이 1건 이상이고, 백업 기록이 없거나 7일 이상 지났을 때. 일수는 지난 시간을 24시간으로 나눈 내림 |
| JSON 내보내기 | Primary 버튼. 처리 중 비활성·스피너. 결과 토스트는 `notifyExportOutcome`. 예외면 `<< 내보내지 못했어요 [다시 시도] >>`, 마지막 백업 시각은 그대로 |
| 가져오기 | `files.pickImportFile()` → 취소면 아무것도 안 함 → 검증 중 시트(`busy`, `파일을 확인하는 중…`) → 통과하면 미리보기 시트(파일명 36칸 줄임, 내보낸 날, 살아 있는 레코드 기준 건수) → `가져오기` → 확인 다이얼로그 → `덮어쓰기` → `applyImport` → `finishImport`(홈 replace, 완료 토스트) |
| 덮어쓰기 확인 | `ConfirmDialog` destructive, 첫 포커스 `취소`. 설명에 기기의 완료 세션·체성분 수, 진행 중 세션이 있으면 `진행 중인 세션도 사라져요.`. `현재 데이터 먼저 내보내기`는 다이얼로그를 닫지 않고 내보낸 뒤 `내보냄`을 붙인다. 취소하면 미리보기로 돌아간다 |
| 오류 시트 | `importErrorView` 내용: 메시지, `기존 데이터는 바뀌지 않았어요.`, 테이블별 목록 20건과 `외 N건`, 3.8절 버튼. `다른 파일 선택`은 파일 선택기를 다시 열고, `오류 내용 복사`는 `navigator.clipboard.writeText`(성공 `<< 오류 내용을 복사했어요 >>`), `다시 시도`는 같은 파일로 다시 쓴다. ImportError가 아닌 예외는 검증 단계면 `NOT_JSON`, 쓰기 단계면 `WRITE_FAILED`로 보인다 |
| 저장소 | `storage.status()`·`estimate()`. 상태 줄을 누르면 안내 시트(4가지 문구). `보존 안 됨`이면 `보존 요청` → 허용 `<< 데이터 보존이 켜졌어요 >>`, 거부 `<< 브라우저가 보존 요청을 받아들이지 않았어요. 백업을 꼭 해 주세요 >>` 뒤 상태를 다시 읽는다. 사용량은 `3.2 MB / 약 1.2 GB`, `estimate()`가 null이면 줄을 숨긴다 |
| 앱 정보 | `appInfo.get()`의 `v{version}`. 시트에 버전·빌드, 주요 오픈소스 라이선스, 기본 운동 데이터 출처(외부 데이터셋 복사 없이 직접 작성, 시드 문서 7장) |

## 3. 명세와 다르게 정한 점

| 항목 | 내용 |
| --- | --- |
| 가져오기 방식 선택 | 처음에는 병합(F-IO-05)이 없어 3.10절 A #3 세그먼트를 숨겼다. FP-88에서 세그먼트(기본값 병합)를 보이게 했다. [가져오기 병합](./data-import-merge.md) 2.5절 |
| CSV로 내보내기 | F-IO-03 미구현이라 5.1절 #8 버튼을 숨겼다 |
| 가져오기 방식 선택 | 병합(F-IO-05)이 아직 없어 T9 0장대로 3.10절 A #3 세그먼트를 숨기고 덮어쓰기 설명만 보인다. `goToSession`(SESSION_IN_PROGRESS) 버튼 처리는 넣어 두었지만 병합 전에는 나오지 않는다 |
| 세그먼트 컴포넌트 | 프로젝트에 `Tabs`가 없어 Radix `ToggleGroup`(단일 선택, `radio` 역할)으로 만들었다 |
| 화면에서 떠날 때 저장 | 5.2절에는 없지만, 1초 안에 탭을 옮기면 바꾼 값이 사라지므로 화면을 떠날 때 기다리던 값을 바로 저장한다 |
| 내보내기 실패 토스트 | 웹 `files.exportFile`은 예외를 `cancelled`로 바꾼다(PI 4.6절). 그래서 실패 토스트는 DB 읽기 실패처럼 `exportBackup`이 예외를 던질 때만 뜨고, 파일 저장 실패는 취소 토스트로 보인다 |
| 오픈소스 라이선스 | 자동 생성 목록이 아니라 주요 의존성 10개를 손으로 적었다. 전체 목록 생성은 남은 일 |

## 4. 인수 조건

테스트는 모두 `src/app/pages/settings/SettingsPage.test.tsx`(RTL)에 있고, 따로 적은 것만 다른 파일이다.

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| AC-ST-1 첫 실행 01:30, 90초 칩, kg, 월요일, 아직 백업하지 않았어요 | 완료 | `AC-ST-1: …` |
| AC-ST-2 `+` → 01:45, 1초 뒤 저장, 토스트 | 완료 | `AC-ST-2: …`, `여러 번 바꾸면 …`, `settingsTexts.test.ts` 조사 |
| AC-ST-3 10초에서 `-` 비활성, `+` → 15초 | 완료 | `AC-ST-3: …` |
| AC-ST-4 700 입력 → 10:00, `+` 비활성 | 완료 | `AC-ST-4: …` |
| AC-ST-5 120초로 바꾸면 돌던 타이머 그대로, 다음 세트 완료 때 02:00 | 완료 | `AC-ST-5: …`(설정 화면에서 바꾼 뒤 `/workout`에서 세트 완료) |
| AC-ST-6 8일 전 백업 → `마지막 백업 후 8일이 지났어요` | 완료 | `AC-ST-6: …`, `backup.test.ts` 백업 권장 경고 |
| AC-ST-7 기록 없음 → 경고 없음 | 완료 | `AC-ST-7: …` |
| AC-ST-8 `보존 안 됨` 시트의 `보존 요청` → persist 호출, 결과 토스트 | 완료 | `AC-ST-8: …`, `보존 요청이 거부되면 …` |
| AC-ST-9 시작 때 persist 1회 | 기존 | `src/domain/platform/requestPersistOnce.test.ts` (FP 플랫폼 작업) |
| AC-ST-10 Android 앱 저장 공간 안내와 JSON 내보내기 | 완료 | `AC-ST-10: …` |
| AC-ST-11 첫 실행, 시스템 다크 → 시스템 선택, (지금: 다크), 키 없음 | 완료 | `AC-ST-11: …` |
| AC-ST-12 다크 → 바로 `dark` 클래스, `fp.theme=dark`, 입력 값 유지, 토스트 없음 | 완료 | `AC-ST-12: …` |
| AC-ST-13 새로고침해도 다크 | 부분 | `테마를 다크로 고르면 새로고침해도 …`(저장값으로 컨트롤러를 다시 시작). 첫 페인트 전 인라인 스크립트는 `themeController.test.ts`가 `index.html` 키를 확인하고, 깜빡임은 Playwright 대상(T9 8장) |
| AC-ST-14·15 시스템 테마 변경 반응 | 기존 | `src/ui/theme/themeController.test.ts`. Android 상태 바는 실기기 확인 |
| AC-ST-16 테마가 백업·가져오기에 영향 없음 | 기존 | 백업 스키마(`src/domain/backup/schema.ts`)에 테마 키가 없고, 가져오기는 IndexedDB만 바꾼다(`importService.ts`) |
| AC-ST-17 차트 색이 다크로 | 기존 | 차트는 CSS 변수만 쓴다(`charts.test.tsx`). 화면 확인은 수동 |
| AC-ST-18 `fp.theme=blue` → 시스템 | 완료 | `AC-ST-18: …` |
| AC-ST-19 Android 스플래시 | 범위 밖 | Capacitor 도입 작업, 실기기 확인 |
| 저장 실패 처리(IA 5.5절), Settings 메모리 기본값 | 완료 | `저장에 실패하면 …`, `Settings를 읽지 못하면 …`, 테마 `저장에 실패하면 …` |
| AC-IO02-13 확인 다이얼로그 건수, 첫 포커스 취소, 취소하면 DB 그대로 | 완료 | `덮어쓰기를 확인하면 …`, `AC-IO02-13: …` |
| AC-IO02-14 먼저 내보내기, 다이얼로그 유지 | 완료 | `AC-IO02-14: …` |
| 덮어쓰기 성공 → 홈 이동, 완료 토스트 | 완료 | `덮어쓰기를 확인하면 …` |
| 잘못된 파일 → 3.8절 메시지(C), 상위 버전(D), 레코드 오류·복사(E), 쓰기 실패·다시 시도 | 완료 | `잘못된 파일이면 …`, `상위 버전 파일이면 …`, `레코드 오류면 …`, `쓰기에 실패하면 …` |
| 기기 건수 | 완료 | `src/data/deviceDataSummary.test.ts` |
| runtime 연결 | 완료 | `src/app/runtime.test.ts` `dataManagement: …` |

## 5. 남은 일

- ~~병합(F-IO-05)~~: FP-88 [가져오기 병합](./data-import-merge.md)에서 처리했다.
- CSV 내보내기(F-IO-03) 버튼과 대상 선택 시트.
- 병합(F-IO-05): 미리보기 시트에 방식 세그먼트를 보이고 `SESSION_IN_PROGRESS` 사전 조건을 검사한다.
- 오픈소스 라이선스 전체 목록을 빌드 때 생성하는 방법.
- AC-ST-13 첫 페인트 확인(Playwright), AC-ST-14·15·19 Android 실기기 확인.

## UI 개선 (FP-105)

- 섹션을 `Card` 면 하나씩으로 묶고 제목을 작은 라벨(`text-xs`, 600, 자간)로 바꿨다.
- `JSON으로 내보내기`, CSV 내보내기, 가져오기, 저장 공간 요청 버튼을 `secondary`로 낮췄다. 경고 박스(`warning-soft`)는 그대로다.
- 보류: 휴식 타이머 기본값을 칩 + `직접 입력` 접힘으로 바꾸는 것은 입력 구조 변경이라 후속으로 남긴다.
