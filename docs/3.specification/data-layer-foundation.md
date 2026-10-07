# 데이터 레이어 기반: Dexie 스키마 v1, Repository 공통 규칙, SettingsRepository

- 작업: FP-49 (상위: FP-37 프로젝트 기반 구축)
- 작성일: 2026-10-07
- 기준 문서: [데이터 모델 v1.1](../1.architectur/mvp-design/data-model-v1.md)(T1) 1·2.8·3장, [앱 수명주기](../1.architectur/mvp-design/app-lifecycle.md)(LC) 2.2·5.4·5.5절, [사전조사 요약](../1.architectur/pre-research-summary.md) 4.3절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/data/dexie/db.ts` | `FitnessDb`(Dexie), `DB_NAME`, `SCHEMA_VERSION=1`, `SCHEMA_V1`, `SCHEMA_VERSIONS`, `registerLifecycleHandlers()`, `createDb()` |
| `src/data/dexie/entityStore.ts` | `EntityStore<T>` — Repository 공통 규칙 구현 |
| `src/data/dexie/settingsRepository.ts` | `DexieSettingsRepository` |
| `src/data/repositories/common.ts` | `NewEntity`, `EntityChanges`, `QueryOptions`, `isAlive()` |
| `src/data/repositories/settingsRepository.ts` | `SettingsRepository` 인터페이스, `SettingsChanges` |
| `src/domain/errors.ts` | `SettingsValidationError` 추가 (T1 8.2절 목록 밖) |
| `src/test/db.ts` | 테스트 DB 하네스 `createTestDbEnv()`, `createTestDb()` |
| `src/test/clock.ts` | 테스트 clock `createTestClock()`(`set`, `advance`), `TEST_NOW` |

## 2. `FitnessDb` 옵션

| 옵션 | 기본값 | 용도 |
| --- | --- | --- |
| `name` | `DB_NAME` (`my-fitness-planner`) | 테스트마다 다른 DB 이름 |
| `version` | `SCHEMA_VERSION` | 이 버전까지의 선언만 적용. 이전 버전으로 DB를 만들 때(LC 5.5절) |
| `versions` | `SCHEMA_VERSIONS` | 동결 스키마·테스트용 업그레이드 함수 주입 |
| `indexedDB`, `IDBKeyRange` | 전역 | 테스트 전용 `IDBFactory` |
| `handlers` | 없음 | `onBlocked`, `onVersionChange`. 생성자에서 열기 전에 등록한다 |

- `onVersionChange`를 주면 `versionchange` 때 연결을 닫고 핸들러를 부른 뒤 `false`를 돌려 Dexie 기본 처리를 막는다(LC 5.4절).
- 스키마를 바꿀 때는 `SCHEMA_VERSIONS`에 새 항목을 **추가**하고 `SCHEMA_VERSION`을 올린다(LC 5.1절).

## 3. Repository 공통 규칙 (`EntityStore<T>`)

| 메서드 | 규칙 |
| --- | --- |
| `build(fields, id?)` / `create(fields, id?)` | UUID v7(또는 고정 id), `createdAt = updatedAt = now`, `deletedAt = null` |
| `update(id, changes)` | `id`·`createdAt`·`deletedAt`은 유지, `updatedAt = now`. 없으면 `undefined` |
| `softDelete(id, at?)` | `deletedAt = updatedAt = at`(기본 now). 이미 삭제됐으면 그대로. 연쇄 삭제는 같은 `at`을 넘긴다 |
| `getById(id, { includeDeleted })`, `list({ includeDeleted })` | 기본은 `deletedAt === null`만 |
| `applyChanges(current, changes)` | 저장 없이 수정 결과만 만든다(트랜잭션 안에서 검증 후 저장할 때) |

각 엔티티 Repository는 `EntityStore`를 필드로 갖고 도메인 규칙을 더한다. 쓰기는 `rw` 트랜잭션 안에서 하며, 바깥 트랜잭션이 있으면 그 안에 포함된다.

## 4. SettingsRepository

| 메서드 | 동작 |
| --- | --- |
| `ensure()` | 하나의 `rw` 트랜잭션에서 `SETTINGS_ID`를 읽고 없으면 `DEFAULT_SETTINGS`로 `add`한다(LC 2.2절 2단계) |
| `get()` | 없으면 `undefined` |
| `update(changes)` | `defaultRestSec`가 10~600 정수가 아니면 `SettingsValidationError`. 없으면 기본값으로 만든 뒤 바꾼다. 결과 전체를 `SettingsSchema`로 검사한다 |

## 5. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/data/dexie/db.test.ts` | 실제 IndexedDB(fake-indexeddb)의 테이블 8개·PK·인덱스(multiEntry, 복합 포함), 버전, 이름·버전 주입 후 업그레이드, `versionchange` 핸들러 |
| `src/data/dexie/entityStore.test.ts` | 생성 시 공통 필드, 수정 시 `updatedAt`, soft delete 후 기본 조회 제외·`updatedAt` 갱신·물리 삭제 없음 |
| `src/data/dexie/settingsRepository.test.ts` | `ensure()` 두 번·두 연결 동시 호출에도 1건과 기본값, `update()` 경계값과 범위 밖 거부 |

## 6. 남은 확인 사항

- FP-49 작업 환경에는 `node_modules`가 없어 테스트·타입 검사를 직접 돌려 보지 못했다. 검증 단계(CI)에서 확인한다.
- `blocked` 이벤트 테스트는 넣지 않았다. LC 5.5절의 fake-indexeddb 지원 여부 확인과 함께 부트 작업에서 다룬다.
