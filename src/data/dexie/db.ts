// Dexie DB 정의 (T1 데이터 모델 3장, 앱 수명주기 5장)
import Dexie, { type DexieOptions, type Table, type Transaction } from 'dexie';
import type {
  BodyMeasurement,
  Exercise,
  Routine,
  RoutineExercise,
  Settings,
  UUID,
  WeeklyPlan,
  WorkoutSession,
  WorkoutSet,
} from '../../domain/types';

/** 앱이 쓰는 IndexedDB 이름 */
export const DB_NAME = 'my-fitness-planner';

/** 현재 스키마 버전. JSON 내보내기의 `schemaVersion`과 같은 값이다(T1 3.1절). */
export const SCHEMA_VERSION = 1;

export const TABLE_NAMES = [
  'exercises',
  'routines',
  'routineExercises',
  'weeklyPlans',
  'workoutSessions',
  'workoutSets',
  'bodyMeasurements',
  'settings',
] as const;
export type TableName = (typeof TABLE_NAMES)[number];

export type SchemaStores = Record<TableName, string>;

/** 스키마 v1 (T1 3.1절). 출시 후에는 고치지 않는다. 바꿀 때는 새 버전을 추가한다(LC 5.1절). */
export const SCHEMA_V1: SchemaStores = {
  exercises: 'id, name, primaryMuscle, equipment, *secondaryMuscles, updatedAt',
  routines: 'id, updatedAt',
  routineExercises: 'id, routineId, exerciseId, updatedAt',
  weeklyPlans: 'id, dayOfWeek, routineId, updatedAt',
  workoutSessions: 'id, status, startedAt, routineId, updatedAt',
  workoutSets: 'id, sessionId, exerciseId, [exerciseId+completedAt], updatedAt',
  bodyMeasurements: 'id, measuredOn, updatedAt',
  settings: 'id',
};

export interface SchemaVersionDefinition {
  version: number;
  /** Dexie `stores()` 인자. 테이블을 지우려면 `null`을 넣는다. */
  stores: Record<string, string | null>;
  /** 데이터 변환 (LC 5.2절 규칙을 따른다) */
  upgrade?: (tx: Transaction) => PromiseLike<unknown> | void;
}

/** 버전 선언 목록. 이전 버전 선언은 지우지 않는다(LC 5.1절 2번). */
export const SCHEMA_VERSIONS: readonly SchemaVersionDefinition[] = [
  { version: 1, stores: SCHEMA_V1 },
];

export interface DbLifecycleHandlers {
  /** 다른 탭이 이전 버전으로 열려 있어 열기·업그레이드가 막힘 (LC 4.5절, 5.4절) */
  onBlocked?: (event: IDBVersionChangeEvent) => void;
  /** 다른 탭이 새 버전으로 열려 함. 이 연결을 닫은 뒤 호출한다 (LC 4.6절, 5.4절) */
  onVersionChange?: (event: IDBVersionChangeEvent) => void;
  /** 업그레이드 함수(`upgrade`)가 실행을 시작함. 부트 상태를 `Upgrading`으로 알리는 데 쓴다 (LC 2.4절, 5.2절 진행 표시) */
  onUpgradeStart?: () => void;
}

export interface FitnessDbOptions extends Pick<DexieOptions, 'indexedDB' | 'IDBKeyRange'> {
  /** DB 이름. 테스트에서는 테스트마다 다른 이름을 쓴다. 기본값 `DB_NAME` */
  name?: string;
  /** 이 버전까지의 선언만 적용한다. 마이그레이션 테스트에서 이전 버전으로 열 때 쓴다(LC 5.5절). 기본값 `SCHEMA_VERSION` */
  version?: number;
  /** 버전 선언 목록. 테스트에서 동결 스키마나 실패하는 업그레이드를 넣을 때 쓴다. 기본값 `SCHEMA_VERSIONS` */
  versions?: readonly SchemaVersionDefinition[];
  /** 열기 전에 등록할 수명주기 핸들러 (LC 2.2절 1단계) */
  handlers?: DbLifecycleHandlers;
}

export class FitnessDb extends Dexie {
  declare exercises: Table<Exercise, UUID>;
  declare routines: Table<Routine, UUID>;
  declare routineExercises: Table<RoutineExercise, UUID>;
  declare weeklyPlans: Table<WeeklyPlan, UUID>;
  declare workoutSessions: Table<WorkoutSession, UUID>;
  declare workoutSets: Table<WorkoutSet, UUID>;
  declare bodyMeasurements: Table<BodyMeasurement, UUID>;
  declare settings: Table<Settings, UUID>;

  /**
   * 이 인스턴스가 선언한 가장 높은 스키마 버전. 열린 뒤 `storedVersion()`이 이보다 크면 저장된 DB가 더 새 버전이다.
   * Dexie 4는 `VersionError`가 나면 버전 없이 다시 열 수 있어 오류 이름만으로는 알 수 없다(LC 4.1절, 9장).
   */
  readonly declaredVersion: number;

  private readonly lifecycleListeners = new Set<DbLifecycleHandlers>();

  constructor(options: FitnessDbOptions = {}) {
    super(options.name ?? DB_NAME, toDexieOptions(options));

    const target = options.version ?? SCHEMA_VERSION;
    const versions = (options.versions ?? SCHEMA_VERSIONS).filter((v) => v.version <= target);
    if (versions.length === 0) {
      throw new Error(`스키마 버전 ${target} 이하의 선언이 없습니다.`);
    }
    this.declaredVersion = Math.max(...versions.map((v) => v.version));
    for (const def of versions) {
      const version = this.version(def.version).stores(def.stores);
      const upgrade = def.upgrade;
      if (upgrade) {
        version.upgrade((tx) => {
          this.forEachListener((h) => h.onUpgradeStart?.());
          return upgrade(tx);
        });
      }
    }

    registerLifecycleHandlers(this, {
      onBlocked: (event) => this.forEachListener((h) => h.onBlocked?.(event)),
      onVersionChange: (event) => this.forEachListener((h) => h.onVersionChange?.(event)),
    });
    if (options.handlers) this.subscribeLifecycle(options.handlers);
  }

  /**
   * 열린 IndexedDB의 스키마 버전. Dexie는 내부 버전으로 `스키마 버전 × 10`을 쓴다(LC 5.2절).
   * 열려 있을 때만 부른다.
   */
  storedVersion(): number {
    return Math.floor(this.backendDB().version / 10);
  }

  /**
   * 수명주기 핸들러를 더한다. 열기 전에 불러야 `blocked`·업그레이드 시작을 받는다(LC 5.4절).
   * `versionchange`가 오면 핸들러가 없어도 연결을 닫는다.
   */
  subscribeLifecycle(handlers: DbLifecycleHandlers): () => void {
    this.lifecycleListeners.add(handlers);
    return () => {
      this.lifecycleListeners.delete(handlers);
    };
  }

  private forEachListener(fn: (handlers: DbLifecycleHandlers) => void): void {
    for (const handlers of [...this.lifecycleListeners]) {
      try {
        fn(handlers);
      } catch (error) {
        console.error('[db] 수명주기 핸들러 오류', error);
      }
    }
  }
}

// 값이 없는 키를 넘기면 Dexie 기본 의존성(전역 indexedDB)을 덮어쓰므로 있는 것만 넘긴다.
function toDexieOptions(options: FitnessDbOptions): DexieOptions {
  const dexieOptions: DexieOptions = {};
  if (options.indexedDB) dexieOptions.indexedDB = options.indexedDB;
  if (options.IDBKeyRange) dexieOptions.IDBKeyRange = options.IDBKeyRange;
  return dexieOptions;
}

/**
 * `blocked`·`versionchange` 핸들러를 등록한다. `db.open()` 전에 불러야 한다(LC 5.4절).
 * `versionchange`는 Dexie 기본 동작에 기대지 않고 직접 연결을 닫은 뒤 핸들러를 부른다.
 */
export function registerLifecycleHandlers(db: Dexie, handlers: DbLifecycleHandlers): void {
  const { onBlocked, onVersionChange } = handlers;
  if (onBlocked) {
    db.on('blocked', (event) => {
      onBlocked(event);
    });
  }
  if (onVersionChange) {
    db.on('versionchange', (event) => {
      db.close();
      onVersionChange(event);
      return false; // Dexie 기본 처리를 막는다
    });
  }
}

/** 앱 DB를 만든다. 열기는 `db.open()` 또는 첫 조회 때 일어난다. */
export function createDb(options: FitnessDbOptions = {}): FitnessDb {
  return new FitnessDb(options);
}
