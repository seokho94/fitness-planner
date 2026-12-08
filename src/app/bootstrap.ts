// 앱 시작 순서와 실패 분류 (LC 2장, 4.1절). 각 단계의 규칙은 소유 모듈에 있고 여기서는 순서만 맡는다.
import type { DbLifecycleHandlers } from '@/data/dexie/db';
import type { SettingsRepository } from '@/data/repositories/settingsRepository';
import { createLocalStoragePrefs, type LocalPrefs } from '@/domain/platform/localPrefs';
import { requestPersistOnce } from '@/domain/platform/requestPersistOnce';
import type { Settings } from '@/domain/types';
import type { Platform } from '@/platform/types';
import { isQuotaExceededError } from '@/ui/components/common/saveFailure';

export type FatalReason =
  | 'IDB_UNAVAILABLE' // 화면 A
  | 'OPEN_FAILED' // 화면 B
  | 'DB_TOO_NEW' // 화면 B 변형 "새 버전"
  | 'OPEN_TIMEOUT' // 화면 B 변형 "응답 없음"
  | 'UPGRADE_FAILED' // 화면 C
  | 'UPGRADE_QUOTA'; // 화면 C 변형 "공간 부족"

export type BootWarning =
  | 'STORAGE_FULL'
  | 'SETTINGS_FALLBACK'
  | 'SEED_FAILED'
  | 'SESSION_LOOKUP_FAILED';

/**
 * LC 2.5절 초안에 `initializing`(DB 열림, 2단계 시작)과 `outdated`(사용 중 versionchange, 화면 D')를 더했다.
 * 두 이벤트가 있어야 BootGate가 2.4절 상태 머신을 그대로 따를 수 있다.
 */
export type BootEvent =
  | { type: 'upgrading' }
  | { type: 'blocked' }
  | { type: 'unblocked' }
  | { type: 'initializing' }
  | { type: 'fatal'; reason: FatalReason }
  | { type: 'ready'; warnings: BootWarning[] }
  | { type: 'outdated' };

export type BootEmit = (event: BootEvent) => void;

/** `Opening`이 이 시간을 넘으면 화면 B "응답 없음" (LC 3.1절) */
export const OPEN_TIMEOUT_MS = 10_000;
/** `Initializing`(2~4단계)이 이 시간을 넘으면 남은 단계를 기다리지 않고 첫 화면을 그린다 (LC 3.1절) */
export const INIT_TIMEOUT_MS = 10_000;

/** 부트가 쓰는 DB 기능. 앱은 `FitnessDb`를 넘긴다. */
export interface BootDb {
  open(): Promise<unknown>;
  close(): void;
  isOpen(): boolean;
  /** 열린 DB의 저장된 스키마 버전 */
  storedVersion(): number;
  /** 코드가 선언한 스키마 버전 */
  readonly declaredVersion: number;
  subscribeLifecycle(handlers: DbLifecycleHandlers): () => void;
}

/** 포그라운드 복귀 처리. 6단계에서 시작하고, versionchange 뒤에는 DB를 다시 열지 않게 알린다(LC 6.3절). */
export interface BootLifecycle {
  start(): void;
  markOutdated(): void;
}

/** 소유 모듈이 나중에 등록하는 단계 (LC 2.5절). 실패하면 reject한다. */
export interface BootSteps {
  /** 3단계 기본 운동 시드 (T3 3.3절) */
  ensureSeed?: () => Promise<unknown>;
  /** 4단계 진행 중 세션 복구 (T6 4.7.3절) */
  recoverInProgressSession?: () => Promise<unknown>;
}

export interface BootDeps extends BootSteps {
  db: BootDb;
  settings: Pick<SettingsRepository, 'ensure'>;
  platform: Platform;
  prefs?: LocalPrefs;
  lifecycle?: BootLifecycle;
  /** 2단계에서 읽은 Settings. 실패하면 불리지 않고 메모리 기본값을 쓴다 */
  onSettings?: (settings: Settings) => void;
  /** 기본값: 전역 `indexedDB`가 있는지 본다 */
  hasIndexedDB?: () => boolean;
  openTimeoutMs?: number;
  initTimeoutMs?: number;
}

// 부트를 다시 할 때 이전 부트의 versionchange 구독을 바꾸려고 DB별로 기억한다.
const versionChangeSubscriptions = new WeakMap<BootDb, () => void>();

/**
 * LC 2장 1~6단계를 실행하고 결과를 `emit`으로 알린다. reject하지 않는다.
 * 1단계 실패만 `fatal`이고, 2~6단계는 실패해도 다음 단계로 넘어가 `ready`(경고 포함)로 끝난다(LC 2.3절).
 */
export async function bootstrap(emit: BootEmit, deps: BootDeps): Promise<void> {
  const { db } = deps;

  // 1. DB 열기
  const hasIndexedDB = deps.hasIndexedDB ?? (() => typeof globalThis.indexedDB !== 'undefined');
  if (!hasIndexedDB()) {
    emit({ type: 'fatal', reason: 'IDB_UNAVAILABLE' });
    return;
  }

  if (db.isOpen()) db.close();
  versionChangeSubscriptions.get(db)?.();
  versionChangeSubscriptions.set(
    db,
    db.subscribeLifecycle({
      // 연결은 FitnessDb가 이미 닫았다(LC 4.6절)
      onVersionChange: () => {
        deps.lifecycle?.markOutdated();
        emit({ type: 'outdated' });
      },
    }),
  );

  const opened = await openDb(db, emit, deps.openTimeoutMs ?? OPEN_TIMEOUT_MS);
  if (!opened.ok) {
    emit({ type: 'fatal', reason: opened.reason });
    return;
  }
  emit({ type: 'initializing' });

  // 2~4. 같은 DB를 쓰므로 순서대로 실행한다
  const warnings = new Set<BootWarning>();
  const initDone = await withTimeout(
    runDataSteps(deps, warnings),
    deps.initTimeoutMs ?? INIT_TIMEOUT_MS,
  );
  if (!initDone) console.warn('[boot] 2~4단계가 늦어 첫 화면을 먼저 그립니다');
  const readyWarnings = [...warnings];

  // 5. 저장소 보존 요청은 기다리지 않는다
  void requestPersistOnce(deps.platform, deps.prefs ?? createLocalStoragePrefs()).catch(
    (error: unknown) => console.error('[boot] 5단계 실패', error),
  );

  // 6. 플랫폼 초기화. 리스너 등록은 바로, 채널 만들기 등은 기다리지 않는다
  void deps.platform.init().catch((error: unknown) => console.error('[boot] 6단계 실패', error));
  try {
    deps.lifecycle?.start();
  } catch (error) {
    console.error('[boot] 복귀 리스너 등록 실패', error);
  }

  emit({ type: 'ready', warnings: readyWarnings });
}

type OpenResult = { ok: true } | { ok: false; reason: FatalReason };

function openDb(db: BootDb, emit: BootEmit, timeoutMs: number): Promise<OpenResult> {
  return new Promise((resolve) => {
    let settled = false;
    let blocked = false;
    let upgradeStarted = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const stopTimer = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    };
    const leaveBlocked = () => {
      if (!blocked) return;
      blocked = false;
      emit({ type: 'unblocked' });
    };

    // 업그레이드 중이거나 다른 탭에 막혀 있으면 Opening이 아니므로 시간 제한을 멈춘다(LC 3.1절)
    const unsubscribe = db.subscribeLifecycle({
      onBlocked: () => {
        if (settled) return;
        stopTimer();
        blocked = true;
        emit({ type: 'blocked' });
      },
      onUpgradeStart: () => {
        if (settled) return;
        stopTimer();
        leaveBlocked();
        if (!upgradeStarted) emit({ type: 'upgrading' });
        upgradeStarted = true;
      },
    });

    const finish = (result: OpenResult) => {
      settled = true;
      stopTimer();
      unsubscribe();
      resolve(result);
    };

    timer = setTimeout(() => {
      if (settled) return;
      finish({ ok: false, reason: 'OPEN_TIMEOUT' });
      // 끝나지 않은 열기를 끊는다. 다시 시도하면 새로 연다.
      db.close();
    }, timeoutMs);

    db.open().then(
      () => {
        if (settled) return;
        if (db.storedVersion() > db.declaredVersion) {
          // 이전 코드로 새 데이터를 다루지 않는다(LC 5.2절 다운그레이드 없음)
          finish({ ok: false, reason: 'DB_TOO_NEW' });
          db.close();
          return;
        }
        leaveBlocked();
        finish({ ok: true });
      },
      (error: unknown) => {
        if (settled) return;
        console.error('[boot] DB 열기 실패', error);
        finish({ ok: false, reason: toFatalReason(error, { upgradeStarted }) });
      },
    );
  });
}

async function runDataSteps(deps: BootDeps, warnings: Set<BootWarning>): Promise<void> {
  const noteQuota = (error: unknown) => {
    if (isQuotaExceededError(error)) warnings.add('STORAGE_FULL');
  };

  // 2. Settings 확보
  try {
    const settings = await deps.settings.ensure();
    deps.onSettings?.(settings);
  } catch (error) {
    console.error('[boot] 2단계 Settings 실패, 기본값으로 계속', error);
    warnings.add('SETTINGS_FALLBACK');
    noteQuota(error);
  }

  // 3. 기본 운동 시드
  if (deps.ensureSeed) {
    try {
      await deps.ensureSeed();
    } catch (error) {
      console.error('[boot] 3단계 시드 실패', error);
      warnings.add('SEED_FAILED');
      noteQuota(error);
    }
  }

  // 4. 진행 중 세션 복구
  if (deps.recoverInProgressSession) {
    try {
      await deps.recoverInProgressSession();
    } catch (error) {
      console.error('[boot] 4단계 세션 복구 실패', error);
      warnings.add('SESSION_LOOKUP_FAILED');
    }
  }
}

/** 시간 안에 끝나면 true */
async function withTimeout(task: Promise<void>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([task.then(() => true as const), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Dexie 오류 → FatalReason (LC 4.1절)

const MAX_CHAIN_DEPTH = 5;

/** 오류와 그 원인들의 이름. Dexie는 원래 오류를 `inner`에, 표준 오류는 `cause`에 담는다. */
function errorNames(error: unknown): string[] {
  const names: string[] = [];
  let current = error;
  while (typeof current === 'object' && current !== null && names.length < MAX_CHAIN_DEPTH) {
    const item = current as { name?: unknown; inner?: unknown; cause?: unknown };
    if (typeof item.name === 'string') names.push(item.name);
    current = item.inner ?? item.cause;
  }
  return names;
}

const UNAVAILABLE_NAMES = ['MissingAPIError', 'SecurityError', 'InvalidStateError'];
const UPGRADE_NAMES = ['UpgradeError', 'AbortError'];

/**
 * 1단계 열기 오류를 화면 원인으로 바꾼다.
 * `upgradeStarted`: 이번 열기에서 업그레이드 함수가 시작됐는지. 시작된 뒤의 실패는 오류 이름과 관계없이 업그레이드 실패로 본다.
 */
export function toFatalReason(
  error: unknown,
  { upgradeStarted = false }: { upgradeStarted?: boolean } = {},
): FatalReason {
  const names = errorNames(error);
  const has = (list: string[]) => names.some((name) => list.includes(name));

  if (names.includes('VersionError')) return 'DB_TOO_NEW';
  if (upgradeStarted || has(UPGRADE_NAMES)) {
    return isQuotaExceededError(error) ? 'UPGRADE_QUOTA' : 'UPGRADE_FAILED';
  }
  if (has(UNAVAILABLE_NAMES)) return 'IDB_UNAVAILABLE';
  return 'OPEN_FAILED';
}
