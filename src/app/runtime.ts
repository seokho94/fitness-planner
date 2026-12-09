// 앱 실행에 필요한 객체를 한 번 만든다: DB, Repository, 부트, 포그라운드 복귀 처리 (LC 2장, 6장)
import { createDb, type FitnessDb } from '@/data/dexie/db';
import { ensureSeed } from '@/data/dexie/ensureSeed';
import { DexieBodyMeasurementRepository } from '@/data/dexie/bodyMeasurementRepository';
import { DexieExerciseRepository } from '@/data/dexie/exerciseRepository';
import { DexieRoutineRepository } from '@/data/dexie/routineRepository';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { DexieSetRepository } from '@/data/dexie/setRepository';
import { DexieSettingsRepository } from '@/data/dexie/settingsRepository';
import { DexieWeeklyPlanRepository } from '@/data/dexie/weeklyPlanRepository';
import type { SettingsRepository } from '@/data/repositories/settingsRepository';
import type { LocalPrefs } from '@/domain/platform/localPrefs';
import { createRestTimerNotifier } from '@/domain/platform/restTimerNotifier';
import type { Settings } from '@/domain/types';
import type { Platform, Unsubscribe } from '@/platform/types';
import { recoverInProgressSession } from '@/state/recoverInProgressSession';
import type { AppRepositories } from '@/state/repositoriesContext';
import { bootstrap, type BootDeps, type BootEmit, type BootEvent, type BootSteps } from './bootstrap';
import { createForegroundLifecycle, type ForegroundLifecycle } from './lifecycle/foreground';

export interface AppRuntime {
  platform: Platform;
  db: FitnessDb;
  settings: SettingsRepository;
  /** 화면이 RepositoriesContext로 받는 Repository */
  repositories: AppRepositories;
  lifecycle: ForegroundLifecycle;
  /** BootGate에 넘길 부트 1회 */
  boot: (emit: BootEmit) => Promise<void>;
  /** 부트 밖에서 생기는 부트 이벤트(복귀 때 DB 다시 열기 실패) 구독 */
  subscribe: (listener: (event: BootEvent) => void) => Unsubscribe;
}

export interface AppRuntimeOptions
  extends BootSteps, Pick<BootDeps, 'hasIndexedDB' | 'openTimeoutMs' | 'initTimeoutMs'> {
  /** 기본값: 앱 DB(`createDb()`). 테스트는 fake-indexeddb DB를 넘긴다 */
  db?: FitnessDb;
  /** 기본값: localStorage */
  prefs?: LocalPrefs;
  onSettings?: (settings: Settings) => void;
}

export function createAppRuntime(platform: Platform, options: AppRuntimeOptions = {}): AppRuntime {
  const { db = createDb(), ensureSeed: seed = () => ensureSeed(db), ...bootOptions } = options;
  const settings = new DexieSettingsRepository(db);
  const sessions = new DexieSessionRepository(db);
  const repositories: AppRepositories = {
    exercises: new DexieExerciseRepository(db),
    routines: new DexieRoutineRepository(db),
    weeklyPlans: new DexieWeeklyPlanRepository(db),
    sessions,
    sets: new DexieSetRepository(db),
    bodyMeasurements: new DexieBodyMeasurementRepository(db),
    ensureSeed: seed,
  };
  const recover =
    bootOptions.recoverInProgressSession ??
    (() => recoverInProgressSession({ sessions, notifier: createRestTimerNotifier(platform) }));
  const listeners = new Set<(event: BootEvent) => void>();

  const lifecycle = createForegroundLifecycle({
    appState: platform.appState,
    db,
    onDbReopenFailed: () => {
      for (const listener of [...listeners]) listener({ type: 'fatal', reason: 'OPEN_FAILED' });
    },
  });

  return {
    platform,
    db,
    settings,
    repositories,
    lifecycle,
    boot: (emit) =>
      bootstrap(emit, {
        ...bootOptions,
        ensureSeed: seed,
        recoverInProgressSession: recover,
        db,
        settings,
        platform,
        lifecycle,
      }),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
