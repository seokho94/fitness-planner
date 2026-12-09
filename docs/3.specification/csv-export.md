# CSV 내보내기 (F-IO-03)

- 작업: FP-87 (상위: FP-44 S 기능 구현)
- 작성일: 2026-12-09
- 기준 문서: [데이터 내보내기·가져오기와 설정 명세](../2.feature/mvp-spec/data-io-settings.md)(T9) 2.4절, 5.1절 #8, 5.2절 `CSV 대상`, 6.1절, 7.4절, [명세 인덱스](../2.feature/mvp-spec/README.md) I-15
- 선행: [내보내기](./data-export.md)(FP-79), [S-16 설정 화면](./settings-screen.md)(FP-81)

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/backup/csv.ts` | 열 정의(`SET_CSV_COLUMNS`, `BODY_CSV_COLUMNS`), `escapeCsvField`(RFC 4180), `toCsv`(BOM + CRLF), `roundCalculated`(계산 열 소수 둘째 자리), `buildSetCsvRows`, `buildBodyCsvRows` |
| `src/domain/backup/fileName.ts` | `csvFileName(target, exportedAt)`: `fitness-planner-sets-…csv`, `fitness-planner-body-…csv` |
| `src/data/csvExportService.ts` | `buildCsv(db, target)`(한 읽기 트랜잭션), `exportCsv(db, target, deps)`: `files.exportFile`에 `text/csv`로 넘긴다 |
| `src/app/pages/settings/CsvExport.tsx` | S-16 `CSV로 내보내기` 버튼과 대상 선택 시트 |
| `src/state/dataManagementContext.ts`, `src/app/runtime.ts`, `src/app/testUtils.tsx` | `DataManagement.exportCsv(target)` 추가와 연결 |

## 2. 핵심 동작

| 항목 | 구현 |
| --- | --- |
| 형식 | 내용 문자열 앞에 U+FEFF를 붙여 UTF-8 파일 첫 바이트가 `EF BB BF`가 된다. 줄바꿈 CRLF(마지막 행 뒤에도), 구분자 `,`. 쉼표·따옴표·줄바꿈이 있는 값만 따옴표로 감싸고 안의 따옴표는 `""`로 쓴다 |
| 운동 기록 대상 | 살아 있는 `COMPLETED` 세션의 살아 있는 완료 세트(워밍업 포함). soft delete된 세션·세트, 미완료 세트, 진행 중 세션은 빠진다 |
| 운동 기록 순서 | 세션 `startedAt` 순, 세션 안에서는 `exerciseOrder`·`setOrder` 순 |
| `exercise_order`·`set_order` | 저장값은 0부터이고 세트 삽입 때 소수가 될 수 있어서, 내보내는 세트 안에서 1부터 순번을 다시 매긴다 |
| `date`, `session_started_at` | 세션 날짜 규칙(`sessionLocalDate`), 로컬 `YYYY-MM-DD HH:mm` |
| `routine_name`, `exercise_name` | soft delete된 루틴·운동도 이름을 쓴다. 자유 세션이면 `routine_name`은 빈 칸 |
| 저장 필드 숫자 | `String(value)` 그대로(`61.25`, `72.35`, `60`). 값 없음은 빈 칸 |
| `volume_kg` | 집계 대상 세트(`isAggregatedSet`, `NORMAL`)이면서 `WEIGHT_REPS`이고 중량·횟수가 있을 때만. `Math.round(x × 100) / 100`으로 `217.04999…`를 `217.05`로 정리한다 |
| 체성분 | 살아 있는 기록만 `measuredOn` 순. `body_fat_kg`는 `bodyFatMassKg` 값을 소수 둘째 자리로 반올림, 체지방률이 없으면 빈 칸 |
| 저장 | `files.exportFile({ mimeType: 'text/csv' })`. `fp.lastBackupAt`은 바꾸지 않는다(T9 5.2절) |
| 화면 | S-16 데이터 영역의 JSON 버튼 아래 Outline 버튼. 시트를 열 때마다 대상은 `운동 기록`, 세그먼트로 `체성분` 선택. 시트에 "백업·복원에는 JSON 파일을 쓰세요" 안내. 처리 중에는 시트를 닫을 수 없다. 저장 `<< CSV 파일을 저장했어요 >>`, 취소 `<< 내보내기를 취소했어요 >>`, 예외 `<< 내보내지 못했어요 [다시 시도] >>` |

## 3. 정의서와 다르게 정한 점

| 항목 | 내용 |
| --- | --- |
| 코드값 열 | `primary_muscle`, `tracking_type`, `set_type`은 한국어 라벨이 아니라 enum 코드(`CHEST`, `WEIGHT_REPS`, `WARMUP`)로 쓴다. T9 6.1절 "값은 사람이 읽는 값"은 ID 대신 이름을 쓰라는 뜻으로 읽었고, 명세 인덱스 6.6절이 CSV `set_type`을 `SetType` enum과 같은 값으로 묶어 두어 스프레드시트 필터·스크립트에서 안정적으로 쓰도록 코드를 택했다 |
| 순번 | 2장 "1부터 순번" 참고. 저장값 + 1이 아니라 다시 매긴 순번이다 |

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| AC-IO03-1 BOM, 헤더 + 3행, 워밍업 행 `volume_kg` 빈 칸 | 완료 | `src/data/csvExportService.test.ts` `AC-IO03-1: …` |
| AC-IO03-2 `body_fat_kg` `13.39` | 완료 | `AC-IO03-2: …`, `src/domain/backup/csv.test.ts` 계산 열 반올림 |
| AC-IO03-3 `weight_kg` `72.35`, `volume_kg` `217.05`, 체성분 `72.35` | 완료 | `AC-IO03-3: …` 2건 |
| 쉼표가 들어간 운동 이름을 따옴표로 감싼다 | 완료 | `쉼표·따옴표가 들어간 운동 이름은 …`, `csv.test.ts` 이스케이프 |
| CSV 첫 바이트가 UTF-8 BOM | 완료 | `AC-IO03-1`(TextEncoder로 `EF BB BF` 확인), `SettingsPage.test.tsx` |
| soft delete된 세션·세트가 빠진다 | 완료 | `soft delete된 세션·세트, 미완료 세트, 진행 중 세션은 빠진다`, 체성분 `soft delete된 기록은 빠지고 …` |
| S-16 버튼·시트·결과 토스트 | 완료 | `src/app/pages/settings/SettingsPage.test.tsx` `CSV로 내보내기 …` 3건 |

## 5. 남은 일

- Android `files` 구현(캐시 쓰기·공유 시트)에서 CSV를 실기기로 확인한다(AC-IO01-4와 같이 Capacitor 도입 작업).
- 스프레드시트 수식 주입(`=`, `+`, `-`, `@`로 시작하는 메모·이름) 처리는 명세에 없어 하지 않았다.
