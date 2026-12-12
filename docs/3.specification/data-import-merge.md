# 가져오기 병합 (F-IO-05)

- 작업: FP-88 (상위: FP-44)
- 작성일: 2026-12-09
- 기준 문서: [데이터 내보내기·가져오기와 설정 명세](../2.feature/mvp-spec/data-io-settings.md)(T9) 6.2절, 3.6·3.7절, 3.10절 A, 7.4절
- 선행: [JSON 가져오기(덮어쓰기)](./data-import.md)(FP-80), [S-16 설정 화면](./settings-screen.md)(FP-81)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/backup/merge.ts` | `mergeBackupData(device, file, { now, seedExerciseIds })`: 레코드 단위 LWW와 보정 1~5단계를 메모리에서 계산하는 순수 함수. 결과는 테이블별로 쓸 레코드(`writes`)와 추가·갱신 건수. `suffixedName(name, n)`: 이름 충돌 접미사(I-11) |
| `src/data/importService.ts` | `ImportMode = 'merge' \| 'overwrite'`, `ImportResult`. `applyImport`가 병합이면 같은 `rw` 트랜잭션 안에서 진행 중 세션 검사 → 8개 테이블 읽기 → `mergeBackupData` → 바뀐 레코드만 `bulkPut` → `ensureSeed` → Settings 확인 |
| `src/app/runtime.ts`, `src/state/dataManagementContext.ts` | `applyImport(backup, mode)`가 `ImportResult`를 돌려준다 |
| `src/app/backup/backupImport.ts` | `importResultText(result)`, `finishImport(navigate, result)`: 병합이면 `가져오기를 마쳤어요. 추가 N건, 갱신 M건` |
| `src/app/pages/settings/ImportBackup.tsx` | 미리보기 시트에 방식 세그먼트(`병합`·`덮어쓰기`, 기본값 병합)와 방식별 설명. 병합은 확인 없이 바로 쓰고 시트를 `busy`로 둔다 |
| `src/app/pages/settings/settingsTexts.ts` | `IMPORT_MODE_OPTIONS`, `importMode`, `importModeMerge` |
| `e2e/support/app.ts` | `importBackupOverwrite`가 세그먼트에서 `덮어쓰기`를 먼저 고른다 |

## 2. 핵심 동작

### 2.1 레코드 단위 LWW

| 경우 | 처리 | 집계 |
| --- | --- | --- |
| 기기에 같은 `id` 없음 | 파일 레코드 추가 | 추가 |
| 파일 `updatedAt` > 기기 | 파일 레코드로 교체(삭제 상태 포함) | 갱신 |
| 파일 `updatedAt` <= 기기 | 기기 유지, 쓰지 않음 | — |
| 기기의 기본 운동(`isCustom=false`) | 항상 기기 유지 | — |

- `updatedAt`은 ISO UTC 밀리초 형식(`z.iso.datetime({ precision: 3 })`)으로 검증되므로 문자열 비교로 순서를 정한다.
- 이긴 쪽 `updatedAt`을 그대로 쓴다. 보정한 레코드만 `now`가 된다.

### 2.2 병합 후 보정 (순서대로)

| 단계 | 대상 | 처리 |
| --- | --- | --- |
| 1 (I-09) | 살아 있는 RoutineExercise·WeeklyPlan 중 부모 Routine·Exercise가 삭제 상태이거나 없는 것 | `deletedAt`은 부모의 `deletedAt`(둘 다 삭제면 늦은 값, 부모가 없으면 `now`), `updatedAt=now`. 기본 운동(기기 레코드가 `isCustom=false`이거나, 레코드가 없어도 시드 id)은 대상이 아니다. 부모는 되살리지 않는다 |
| 2 | 같은 루틴 안 같은 `exerciseId`의 살아 있는 항목 2개 이상 | `updatedAt`이 가장 늦은 1개만 남기고 나머지 `deletedAt=updatedAt=now`. 그 루틴의 살아 있는 항목 `orderIndex`를 0부터 다시 매기고, 값이 바뀐 항목만 `updatedAt=now` |
| 3 | 같은 `dayOfWeek`의 살아 있는 WeeklyPlan 2개 이상 | 가장 늦은 1개만 남김 |
| 4 | 같은 `measuredOn`의 살아 있는 BodyMeasurement 2개 이상 | 가장 늦은 1개만 남김 |
| 5 (I-11) | 살아 있는 운동 이름 겹침(`normalizeName`, 대소문자·공백 무시) | 기본 운동이 있으면 기본 운동, 없으면 `updatedAt`이 가장 늦은 운동이 이름을 지킨다. 나머지 사용자 정의 운동은 ` (2)`, ` (3)`…을 붙이고 `updatedAt=now`. 붙인 결과가 다른 살아 있는 운동과 또 겹치면 다음 번호 |

- `updatedAt`이 같으면 `id`가 큰 쪽을 남긴다. 결과가 항상 같게 하려는 순서일 뿐 의미는 없다.
- 보정으로 바뀐 레코드는 "갱신"으로 센다. 이번 병합에서 추가한 레코드를 보정하면 "추가"로만 센다.
- 보정 레코드의 `updatedAt=now`가 파일 값보다 늦으므로 같은 파일을 다시 병합하면 추가 0건, 갱신 0건이다(AC-IO05-5·6).

### 2.3 이름 충돌 접미사 (I-11)

`suffixedName`은 이름을 코드 포인트 배열로 나눠 `이름 + 접미사`의 UTF-16 길이가 50 이하가 될 때까지 뒤에서 한 글자씩 뺀다. 남은 이름 끝 공백은 지운다. 코드 포인트 단위로 자르므로 이모지 서로게이트 쌍을 가르지 않고, UTF-16 길이로 재므로 백업 Zod 스키마(`max(50)`)와 폼 검사(코드 포인트 50자)를 모두 통과한다.

### 2.4 진행 중 세션과 트랜잭션

- 병합은 트랜잭션 안에서 기기에 살아 있는 `IN_PROGRESS` 세션이 있는지 먼저 본다. 있으면 아무것도 쓰지 않고 `ImportError('SESSION_IN_PROGRESS')`를 던진다. 이 오류는 `WRITE_FAILED`로 바꾸지 않고 그대로 올린다. 오류 시트의 `세션으로 이동`은 `/workout`(S-08)으로 간다.
- 파일 안 진행 중 세션은 6-2단계에서 1개 이하로 검증되고 기기에는 없으므로 병합 결과도 1개 이하다.
- 읽기·비교·쓰기를 모두 한 `rw` 트랜잭션에서 한다. 중간에 예외가 나면 IndexedDB가 되돌린다. 예외 분류(`QUOTA_EXCEEDED`·`WRITE_FAILED`)는 덮어쓰기와 같다.
- 커밋 뒤 마무리(휴식 타이머 상태 초기화, Settings 재통지, 진행 중 세션 복구)는 덮어쓰기와 같다.

### 2.5 S-16 방식 선택 (T9 3.10절 A #3)

- `ToggleGroup`(role `radio`) `병합 | 덮어쓰기`, 기본값 `병합`. 설명은 병합 `기존 기록은 두고, 같은 항목은 최근에 수정된 쪽을 남겨요.`, 덮어쓰기 `기기의 데이터를 모두 지우고 파일 내용으로 바꿔요.`
- `가져오기`: 병합은 바로 쓰고 시트·버튼을 `busy`로 둔다. 덮어쓰기는 3.9절 확인 다이얼로그를 연다. 확인 다이얼로그에서 취소하면 덮어쓰기가 선택된 미리보기로 돌아간다.
- 오류 시트의 `다시 시도`는 실패한 방식 그대로 다시 쓴다.

## 3. 명세와 다르게 정한 점

| 항목 | 내용 |
| --- | --- |
| 기본 운동과 이름 충돌 | 6.2절 5단계는 사용자 정의 운동끼리만 말한다. 사용자 정의 운동이 기본 운동 이름과 겹치면 기본 운동 이름을 지키고 사용자 정의 운동에 접미사를 붙였다(기본 운동은 이름을 바꿀 수 없음) |
| 보정 1단계 시드 판단 | 기기에 레코드가 없는 운동이라도 앱 시드 id면 살아 있는 부모로 본다. 시드는 병합 직후 `ensureSeed`로 채워진다 |
| 같은 시각 순서 | 2~5단계에서 `updatedAt`이 같으면 `id` 큰 쪽을 남긴다(명세에 없음) |
| `SESSION_IN_PROGRESS` 검사 위치 | 화면에서 따로 검사하지 않고 `applyImport`가 트랜잭션 안에서 검사한다. 검사와 쓰기 사이에 다른 탭이 세션을 시작하는 틈이 없다 |

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| 같은 id의 레코드는 updatedAt이 늦은 쪽이 남는다 | 완료 | `merge.test.ts` `AC-IO05-1`, `파일 updatedAt이 같거나 이르면…`, `importService.test.ts` `AC-IO05-1`, `같은 id인데 기기 updatedAt이 늦으면…` |
| 같은 measuredOn의 측정 기록 두 개를 병합하면 살아 있는 레코드가 1건 | 완료 | 두 테스트 파일 `같은 measuredOn의 측정 기록…` |
| 삭제된 루틴을 참조하는 WeeklyPlan은 병합 뒤 soft delete | 완료 | 두 테스트 파일 `AC-IO05-6` |
| 병합 도중 예외를 흉내 내면 기존 데이터가 그대로 | 완료 | `importService.test.ts` `병합 도중 예외가 나면…`(`routineExercises.bulkPut` 실패), `병합 중 QuotaExceededError면…` |
| AC-IO05-1 같은 id 루틴, 파일 9/22 → 파일 쪽, 갱신 1건 | 완료 | `merge.test.ts`, `importService.test.ts` |
| AC-IO05-2 기기 9/23 삭제, 파일 9/10 살아 있음 → 삭제 유지 | 완료 | `merge.test.ts` |
| AC-IO05-3 다른 id 월요일 WeeklyPlan → 늦은 1개만 | 완료 | `merge.test.ts`, `importService.test.ts` |
| AC-IO05-4 진행 중 세션 → `SESSION_IN_PROGRESS` 시트, `세션으로 이동` → S-08, DB 그대로 | 완료 | `importService.test.ts`, `SettingsPage.test.tsx` |
| AC-IO05-5 같은 파일 다시 병합 → 추가 0건, 갱신 0건 | 완료 | `importService.test.ts` |
| AC-IO05-6 R 삭제 → E1·W 같은 `deletedAt`, `updatedAt`=병합 시각, 재병합 0건 | 완료 | `merge.test.ts`, `importService.test.ts`. 항목의 `deletedAt`이 루틴과 같아 루틴 되살리기(`restore`)가 항목도 함께 되살린다. 홈 화면 표시는 따로 확인하지 않았다 |
| AC-IO05-7 50자 이름 → 앞 46자 + ` (2)`, 파일 쪽 그대로 | 완료 | `merge.test.ts`, `importService.test.ts` |
| 방식 선택(기본 병합, 설명 전환), 병합 결과 토스트 | 완료 | `SettingsPage.test.tsx` `백업 파일 가져오기 — 병합`, `backupImport.test.ts` |

## 5. 남은 일

- 병합 E2E 시나리오(`backup.spec.ts`)는 아직 없다. [E2E 핵심 시나리오](./e2e-core-scenarios.md) 4장.
- 서로 다른 운동이 같은 루틴에서 같은 `orderIndex`를 갖게 되는 경우(기기와 파일이 각자 항목을 더함)는 6.2절에 보정 규칙이 없어 그대로 둔다. 2단계처럼 다시 매길지는 명세에서 정해야 한다.
