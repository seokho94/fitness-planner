# JSON 가져오기(복원): 검증·버전 확인·덮어쓰기·롤백 (F-IO-02)

- 작업: FP-80 (상위: FP-43 데이터 내보내기·가져오기와 설정)
- 작성일: 2026-12-09
- 기준 문서: [데이터 내보내기·가져오기와 설정 명세](../2.feature/mvp-spec/data-io-settings.md)(T9) 3장, 7.2절, 8장
- 선행: [백업 파일 스키마와 내보내기](./data-export.md)(FP-79)
- S-16 설정 화면의 가져오기 버튼, 방식 선택 시트(3.10절 A), 덮어쓰기 확인 다이얼로그(3.9절, B), 오류 시트(C~E)는 이 작업 범위가 아니다. 화면은 아래 `runtime.prepareImport()`·`runtime.applyImport()`·`finishImport()`와 `importErrorView()`·`importErrorCopyText()`를 쓴다.
- 병합(F-IO-05)은 FP-88에서 `ImportMode`에 `'merge'`를 더했다. [가져오기 병합](./data-import-merge.md)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/backup/importValidation.ts` | 2~6단계 순수 함수. `checkImportFileSize`, `validateBackupText`/`validateBackupValue`(파싱·봉투·버전·레코드·파일 내부 규칙), `checkIntegrity`, `zodIssueMessage`. 결과 `ValidatedBackup`(Zod 출력 레코드, `counts`, 미리보기 건수) |
| `src/domain/backup/importErrors.ts` | 오류 코드 11개, `ImportError`, 3.8절 메시지 `importErrorMessage`, 오류 시트 내용 `importErrorView`(테이블별 묶음 20건, `외 N건` 수, 버튼), 복사 텍스트 `importErrorCopyText` |
| `src/domain/backup/fieldLabels.ts` | 테이블·필드 표시 이름, `은/는` 조사 선택 |
| `src/domain/backup/migrations.ts` | `BACKUP_MIGRATIONS`(v1은 비어 있음), `migrateBackupData` |
| `src/data/importService.ts` | `prepareImport(file)`(크기 → `file.text()` → 검증), `applyImport(db, backup, mode)`(한 `rw` 트랜잭션 덮어쓰기), `isQuotaExceeded` |
| `src/app/runtime.ts` | `runtime.prepareImport`, `runtime.applyImport`(쓰기 + 커밋 뒤 마무리) |
| `src/app/backup/backupImport.ts` | `finishImport(navigate)`: 홈으로 replace, `<< 백업 파일로 데이터를 바꿨어요 >>` |
| `src/domain/backup/__fixtures__/` | T9 8장 고정 파일: `not-json.json`, `wrong-format.json`, `version-too-new.json`, `record-errors.json`, `broken-reference.json`, `two-in-progress.json` |

## 2. 핵심 동작

| 단계 | 구현 |
| --- | --- |
| 2. 크기 | 50 MB(`50 × 1024 × 1024` 바이트) 초과면 `FILE_TOO_LARGE`. `file.text()`를 부르지 않는다 |
| 3. 파싱 | `JSON.parse` 실패(읽기 실패 포함) → `NOT_JSON` |
| 4. 봉투 | 객체가 아니거나 `format`이 다르면 `NOT_BACKUP`. `format`이 맞으면 `schemaVersion`이 양의 정수인지 먼저 봐서 `VERSION_INVALID`를 구분한다. 나머지 봉투 오류(`exportedAt`, `data` 없음)는 `NOT_BACKUP` |
| 5. 버전 | 앱보다 크면 `VERSION_TOO_NEW`(파일 버전·앱 버전을 담고 레코드는 보지 않는다). 작으면 `migrateBackupData`로 v → v+1을 차례로 적용하고, 변환이 없거나 예외면 `MIGRATION_FAILED` |
| 6-1. 레코드 | 8개 테이블 키가 배열이 아니면 `{테이블} 목록이 없어요`. 레코드마다 `BackupTablesV1[table].safeParse`. 오류는 최대 1,000건, 오류 레코드 수와 전체 레코드 수를 함께 담아 `RECORD_INVALID`. 알 수 없는 필드는 Zod strip으로 지운다 |
| 6-2. 파일 내부 규칙 | 3.4절 표 전부: id 중복(전체), 참조 무결성(전체, 운동은 앱 시드도 허용), trackingType별 필드(세트·루틴 항목, 참조 운동이 없으면 건너뜀), 살아 있는 `IN_PROGRESS` 1개, 같은 루틴 안 `exerciseId` 중복, 요일 중복, 측정일 중복, 운동 이름 중복(`normalizeName`), settings 0~1개, `counts` 일치. 위반이 있으면 `INTEGRITY` |
| 8. 쓰기 | `db.transaction('rw', db.tables)` 안에서 8개 테이블 `clear()` → `BACKUP_TABLE_NAMES` 순서로 `bulkAdd` → `ensureSeed(db)` → `DexieSettingsRepository.ensure()`. 예외가 나면 Dexie가 abort해 IndexedDB가 되돌린다. 수동 롤백 코드는 없다. `QuotaExceededError`(Dexie의 `inner`·`failures` 안 포함)면 `QUOTA_EXCEEDED`, 그 밖은 `WRITE_FAILED`. 상세는 `console.error` |
| 9. 마무리 | `runtime.applyImport`가 커밋 뒤에만 `useRestTimerStore.reset()` → `settings.ensure()` 결과를 `onSettings`로 다시 알림 → `recoverInProgressSession`(지난 `restTimerEndsAt`을 `null`로). 이 셋은 실패해도 가져오기는 끝난 것으로 보고 로그만 남긴다. 화면은 이어서 `finishImport(navigate)`를 부른다. `lastBackupAt`은 바꾸지 않는다 |

오류 문구 변환(3.8절)

| Zod issue | 문구 |
| --- | --- |
| `invalid_type`, 원본 값이 없음 | `{라벨} 값이 필요해요` |
| `invalid_type`(값 있음), `invalid_format` 등 | `{라벨} 형식이 올바르지 않아요` |
| `too_big` / `too_small` | `{라벨}은(는) {max}{단위} 이하여야 해요` / `{min}{단위} 이상이어야 해요`. 단위는 문자열 `자`, 배열 `개`, 수는 없음 |
| `invalid_value`(열거값·리터럴) | `{라벨} 값({값})을 알 수 없어요` |
| `custom`(refine) | refine 문구 그대로 |

- 화면 줄은 `- {n}번째: {문구}`(1부터, 천 단위 쉼표). 테이블 전체 오류는 `- {문구}`.
- 복사 텍스트의 줄은 `{table}[{0부터 index}] id={id} {path}: {Zod 원문 메시지}`. 6-2단계 오류는 화면 문구를 그대로 쓴다.

## 3. 명세와 다르게 정한 점

| 항목 | 내용 |
| --- | --- |
| 설정 id 규칙 추가 | 3.4절 settings 규칙에 "`id`가 `SETTINGS_ID`와 다르면 `설정 id가 앱과 달라요`(INTEGRITY)"를 더했다. 앱은 고정 id로만 Settings를 읽으므로(T1 2.8절), 다른 id를 그대로 넣으면 복원한 설정이 쓰이지 않고 기본값 레코드가 하나 더 생긴다 |
| 필드 라벨 위치 | 3.8절은 폼과 같은 `fieldLabels.ts`를 쓰라고 하지만 폼 쪽에 그런 사전이 없다. 가져오기용으로 `src/domain/backup/fieldLabels.ts`를 새로 두었다 |
| 6-1 실패 시 6-2 생략 | 레코드 오류가 있으면 6-2단계는 돌리지 않고 `RECORD_INVALID`만 돌려준다(6-2단계는 검증된 레코드 모양을 전제로 한다) |
| 마이그레이션 뒤 `counts` | 파일 버전이 현재 버전과 같을 때만 `counts`를 비교한다. 이전 버전 파일은 변환으로 레코드 수가 달라질 수 있다 |
| 참조 메시지 | `연결된 운동을 찾을 수 없어요 (id)`처럼 id를 뒤에 붙였다 |

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| AC-IO02-1 빈 기기 덮어쓰기 → 8개 테이블 같음, 홈 replace, 완료 토스트 | 완료 | `src/data/importService.test.ts` `AC-IO02-1: …`, `src/app/backup/backupImport.test.ts` |
| AC-IO02-2 JSON 아님 → "이 앱의 백업 파일이 아니에요" | 완료 | `importValidation.test.ts`, `importService.test.ts` |
| AC-IO02-3 `format` 없음·다름 → 같은 문구 | 완료 | `importValidation.test.ts` |
| AC-IO02-4 `schemaVersion: 2` → 버전 오류, 파일 버전 2 / 이 앱 버전 1, 레코드 검증·쓰기 없음 | 완료 | `importValidation.test.ts`, `importService.test.ts`(DB 그대로) |
| AC-IO02-5 `"1"`·`0` → `VERSION_INVALID` | 완료 | `importValidation.test.ts` |
| AC-IO02-6 4,210개 중 3개 오류, 테이블별 3줄 | 완료 | `importValidation.test.ts` |
| AC-IO02-7 복사 텍스트 3줄 | 완료 | `importValidation.test.ts` (클립보드 쓰기는 S-16 화면) |
| AC-IO02-8 시드에도 없는 운동 참조 → INTEGRITY | 완료 | 두 테스트 파일 |
| AC-IO02-9 진행 중 세션 2개 | 완료 | `importValidation.test.ts` |
| AC-IO02-10 `DURATION` 세트에 중량 | 완료 | `importValidation.test.ts` |
| AC-IO02-11 세 번째 테이블 `bulkAdd` 예외 → 롤백, `WRITE_FAILED` | 완료 | `importService.test.ts` |
| AC-IO02-12 `QuotaExceededError` → 롤백, `QUOTA_EXCEEDED` | 완료 | `importService.test.ts` |
| AC-IO02-13 덮어쓰기 확인 다이얼로그 | 완료 | FP-81 [S-16 설정 화면](./settings-screen.md) |
| AC-IO02-14 확인 다이얼로그에서 먼저 내보내기 | 완료 | FP-81 [S-16 설정 화면](./settings-screen.md) |
| AC-IO02-15 빠진 기본 운동 채움, 파일 레코드 유지 | 완료 | `importService.test.ts` |
| AC-IO02-16 빈 settings → 기본값 | 완료 | `importService.test.ts` |
| AC-IO02-17 51 MB → 파싱하지 않음 | 완료 | 두 테스트 파일 |
| AC-IO02-18 진행 중 세션 복구, 지난 `restTimerEndsAt` 지움 | 완료 | `src/app/runtime.test.ts` `AC-IO02-18: …` (배너 표시는 홈의 `getInProgress` 조회로 확인) |
| AC-IO02-19 V-10 위반 → `RECORD_INVALID` | 완료 | `importValidation.test.ts` |
| AC-IO02-20 같은 루틴 같은 운동 → INTEGRITY | 완료 | `importValidation.test.ts` |
| AC-IO02-21 미완료 세트 `reps: 0` → `too_small` 문구 | 완료 | `importValidation.test.ts` |
| 라운드트립: 내보내기 → 새 DB → 가져오기, 8개 테이블 같음 | 완료 | `importService.test.ts` `라운드트립` |
| 범위 오류 파일 → 오류 코드, 기존 데이터 그대로 | 완료 | `importService.test.ts` `레코드 하나가 범위 오류인 …` |
| 쓰기 중 예외 → 기존 데이터 그대로 | 완료 | `AC-IO02-11`, `AC-IO02-12`, `runtime.test.ts` `쓰기에 실패하면 …` |

## 5. 남은 일

- S-16 화면: 파일 선택(`platform.files.pickImportFile()`), 방식 선택 시트·미리보기(`ValidatedBackup.preview`), 덮어쓰기 확인 다이얼로그(AC-IO02-13·14), 오류 시트와 `오류 내용 복사` 클립보드, 쓰는 동안 `busy`.
- ~~병합(F-IO-05, S23)~~: FP-88 [가져오기 병합](./data-import-merge.md)에서 처리했다.
