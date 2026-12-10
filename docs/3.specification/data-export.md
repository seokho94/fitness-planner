# 백업 파일 스키마와 전체 데이터 JSON 내보내기 (F-IO-01)

- 작업: FP-79 (상위: FP-43 데이터 내보내기·가져오기와 설정)
- 작성일: 2026-12-09
- 기준 문서: [데이터 내보내기·가져오기와 설정 명세](../2.feature/mvp-spec/data-io-settings.md)(T9) 2장, 3.3절, 4.3절, 5.2·5.3절, 7.1절, [앱 시작 순서·장애 처리](../1.architectur/mvp-design/app-lifecycle.md)(LC) 4.3·4.4·4.7절
- S-16 설정 화면의 `JSON으로 내보내기` 버튼과 마지막 백업 표시·경고는 이 작업 범위가 아니다. 화면은 아래 `runtime.exportBackup()`과 `readLastBackupAt()`을 쓴다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/backup/schema.ts` | `BACKUP_FORMAT`, `BACKUP_TABLE_NAMES`(data 키 8개와 순서), 봉투 `BackupEnvelopeSchema`(가져오기 4단계), 레코드 `BackupTablesV1`(가져오기 6-1단계), 파일 전체 `BackupFileV1Schema`(자체 검사·테스트) |
| `src/domain/backup/fileName.ts` | `backupFileName(exportedAt)`: date-fns `format(…, 'yyyyMMdd-HHmmss')`, 로컬 시간대 |
| `src/domain/backup/lastBackup.ts` | `fp.lastBackupAt` 읽기·기록, `BACKUP_REMIND_DAYS = 7` |
| `src/domain/backup/__fixtures__/valid-v1.json` | T9 2.3절 예시 파일 그대로(T9 8장 고정 파일 이름) |
| `src/data/backupService.ts` | `exportBackup(db, deps)`(일반), `emergencyExport(options)`(LC 4.3절 비상), `readAllTables`, `buildBackupFile` |
| `src/app/backup/backupExport.ts` | 결과 토스트 문구와 `notifyExportOutcome` |
| `src/app/runtime.ts`, `src/app/App.tsx` | `runtime.exportBackup()`·`runtime.emergencyExport()`를 만들고 `BootGate`의 `onExport`(화면 E)·`onEmergencyExport`(화면 B·C)에 연결 |

## 2. 핵심 동작

| 항목 | 구현 |
| --- | --- |
| 읽기 | `db.tables` 전체를 `db.transaction('r', …)` 하나로 `toArray()`. soft delete 레코드, 기본 운동, 진행 중 세션과 `restTimerEndsAt`을 거르지 않는다 |
| 파일 구조 | `format`, `schemaVersion`, `exportedAt`(UTC ISO), `app`(`appInfo` 포트의 `version`·`platform`), `counts`(테이블별 길이), `data`(키 순서 `BACKUP_TABLE_NAMES`). `JSON.stringify` 들여쓰기 없음 |
| 저장 | `platform.files.exportFile({ fileName, mimeType: 'application/json', content })`. 웹은 Blob 다운로드(T9 4.3절) |
| 마지막 백업 시각 | 결과가 `saved`·`shared`면 `exportedAt`을 `fp.lastBackupAt`에 기록. `cancelled`나 예외면 그대로 둔다 |
| 자체 검사 | `schemaVersion`이 현재 버전일 때 `BackupFileV1Schema.safeParse`. 실패해도 내보내고 `selfCheckPassed: false`를 돌려준다. 상세는 `console.warn` |
| 비상 내보내기 | 스키마를 선언하지 않은 `new Dexie(DB_NAME)`로 열어 저장된 테이블 그대로 읽고 `schemaVersion = floor(db.verno)`. DB가 없으면 Dexie가 `NoSuchDatabaseError`로 열기를 거부하므로 빈 DB를 만들지 않고 reject한다. 끝나면 인스턴스를 닫는다 |
| 장애 화면 | 화면 B·C는 비상 내보내기, 화면 E는 일반 내보내기(DB가 열려 있음). 성공 `<< 백업 파일을 저장했어요 >>`, 취소 `<< 내보내기를 취소했어요 >>`, 자체 검사 실패 경고 토스트. 실패는 기존 `ExportButton`이 `<< 백업을 내보내지 못했어요 >>`를 띄우고 버튼을 비활성으로 바꾼다. 화면 A·D·D'는 LC 4.1절 표대로 버튼이 없다 |
| 테이블 이름 | `TABLE_NAMES`(Dexie)와 `BACKUP_TABLE_NAMES`가 어긋나면 `backupService.ts`에서 타입 오류가 난다 |

## 3. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| AC-IO01-1 8개 테이블, soft delete 세트 `deletedAt` 포함 | 완료 | `src/data/backupService.test.ts` `AC-IO01-1: …` |
| AC-IO01-2 `DURATION` 세트 `durationSec`, `weight`·`reps` null | 완료 | `AC-IO01-2: …` |
| AC-IO01-3 파일명 `fitness-planner-backup-20260924-211000.json`, `exportedAt` UTC | 완료 | `backupService.test.ts` `AC-IO01-3: …`, `src/domain/backup/backup.test.ts` 파일명 |
| AC-IO01-4 Android 공유 | 부분 | `shared` 결과면 백업 시각을 기록하는 것만 확인. Android `files` 구현(캐시 쓰기·공유 시트)은 Capacitor 도입 작업에서 실기기 확인 |
| AC-IO01-5 공유 취소면 백업 시각 그대로 | 완료 | `AC-IO01-5: …`. 취소 토스트는 `notifyExportOutcome` |
| AC-IO01-6 웹 다운로드, 백업 시각 갱신 | 완료 | `AC-IO01-6: …` |
| AC-IO01-7 진행 중 세션·세트·`restTimerEndsAt` 포함 | 완료 | `AC-IO01-7: …` |
| 내보낸 JSON이 백업 Zod 스키마를 통과하고 data 키 8개 | 완료 | `AC-IO01-1`, `빈 DB도 …` |
| soft delete 레코드 포함 | 완료 | `soft delete된 운동·루틴·체성분도 …` |
| 2.3절 예시 파일이 스키마 통과 | 완료 | `backup.test.ts` `T9 2.3절 예시 파일이 …` |
| 장애 화면 비상 내보내기 연결 | 완료 | `src/app/boot/BootGate.test.tsx` `화면 C: …`, 화면 E 내보내기 |

## 4. 남은 일

- S-16 화면의 내보내기 버튼(처리 중 스피너, 실패 토스트 `[다시 시도]`), 마지막 백업 표시와 5.3절 경고.
- 웹 `files.exportFile`은 예외를 `cancelled`로 바꿔 돌려준다(PI 4.6절). T9 2.1절 "파일 쓰기 실패" 토스트와 맞추려면 S-16 작업에서 처리 방식을 정한다.
