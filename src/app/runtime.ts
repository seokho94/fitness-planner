// 앱 실행에 필요한 객체를 한 번 만든다: DB, Repository, 부트, 포그라운드 복귀 처리, 백업 내보내기·가져오기 (LC 2장, 6장, T9 2·3장)
import {
  emergencyExport,
  exportBackup,
  type BackupExportOutcome,
  type EmergencyExportOptions,
} from '@/data/backupService';
import { exportCsv } from '@/data/csvExportService';
import { readDeviceDataSummary } from '@/data/deviceDataSummary';
import { createDb, type FitnessDb } from '@/data/dexie/db';
import {
  applyImport,
  prepareImport,
  type ImportMode,
  type ImportResult,
} from '@/data/importService';
import { ensureSeed } from '@/data/dexie/ensureSeed';
import { DexieBodyMeasurementRepository } from '@/data/dexie/bodyMeasurementRepository';
import { DexieExerciseRepository } from '@/data/dexie/exerciseRepository';
import { DexieRoutineRepository } from '@/data/dexie/routineRepository';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { DexieSetRepository } from '@/data/dexie/setRepository';
import { DexieSettingsRepository } from '@/data/dexie/settingsRepository';
import { DexieWeeklyPlanRepository } from '@/data/dexie/weeklyPlanRepository';
import type { SettingsRepository } from '@/data/repositories/settingsRepository';
import type { ValidatedBackup } from '@/domain/backup/importValidation';
import { readLastBackupAt } from '@/domain/backup/lastBackup';
import { createLocalStoragePrefs, type LocalPrefs } from '@/domain/platform/localPrefs';
import { createRestTimerNotifier } from '@/domain/platform/restTimerNotifier';
import type { Settings } from '@/domain/types';
import type { Platform, Unsubscribe } from '@/platform/types';
import { recoverInProgressSession } from '@/state/recoverInProgressSession';
import type { DataManagement } from '@/state/dataManagementContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import type { AppRepositories } from '@/state/repositoriesContext';
import {
  bootstrap,
  type BootDeps,
  type BootEmit,
  type BootEvent,
  type BootSteps,
} from './bootstrap';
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
  /** 일반 내보내기 (T9 2장). 열린 앱 DB를 읽는다 */
  exportBackup: () => Promise<BackupExportOutcome>;
  /** 비상 내보내기 (LC 4.3절). 앱 DB를 열지 못한 화면 B·C에서 별도 인스턴스로 연다 */
  emergencyExport: () => Promise<BackupExportOutcome>;
  /** 가져오기 2~6단계 (T9 3.1절). DB를 바꾸지 않고, 실패하면 ImportError를 던진다 */
  prepareImport: (file: Pick<Blob, 'size' | 'text'>) => Promise<ValidatedBackup>;
  /**
   * 가져오기 8단계와 9단계의 데이터 쪽 마무리 (T9 3.6·3.7절). 커밋한 뒤에만 Zustand 상태를 초기화하고
   * Settings를 다시 읽고 진행 중 세션을 복구한다. 쓰기에 실패하면 ImportError를 던지고 아무것도 바꾸지 않는다.
   * 화면 이동과 토스트는 `finishImport`가 맡는다.
   */
  applyImport: (backup: ValidatedBackup, mode?: ImportMode) => Promise<ImportResult>;
  /** S-16 화면이 DataManagementContext로 받는 기능 (T9 5장) */
  dataManagement: DataManagement;
}

export interface AppRuntimeOptions
  extends BootSteps, Pick<BootDeps, 'hasIndexedDB' | 'openTimeoutMs' | 'initTimeoutMs'> {
  /** 기본값: 앱 DB(`createDb()`). 테스트는 fake-indexeddb DB를 넘긴다 */
  db?: FitnessDb;
  /** 기본값: localStorage */
  prefs?: LocalPrefs;
  onSettings?: (settings: Settings) => void;
  /** 비상 내보내기가 열 DB. 기본값: 앱 DB와 같은 이름, 전역 indexedDB. 테스트는 fake-indexeddb를 넘긴다 */
  emergencyDb?: Pick<EmergencyExportOptions, 'dbName' | 'indexedDB' | 'IDBKeyRange'>;
}

export function createAppRuntime(platform: Platform, options: AppRuntimeOptions = {}): AppRuntime {
  const {
    db = createDb(),
    ensureSeed: seed = () => ensureSeed(db),
    prefs = createLocalStoragePrefs(),
    emergencyDb,
    onSettings,
    ...bootOptions
  } = options;
  const exportDeps = { files: platform.files, appInfo: platform.appInfo, prefs };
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

  const runtime: AppRuntime = {
    platform,
    db,
    settings,
    repositories,
    lifecycle,
    boot: (emit) =>
      bootstrap(emit, {
        ...bootOptions,
        onSettings,
        ensureSeed: seed,
        recoverInProgressSession: recover,
        prefs,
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
    exportBackup: () => exportBackup(db, exportDeps),
    emergencyExport: () => emergencyExport({ dbName: db.name, ...emergencyDb, ...exportDeps }),
    prepareImport,
    async applyImport(backup, mode = 'overwrite') {
      const result = await applyImport(db, backup, mode);
      // 아래는 커밋 뒤라 실패해도 가져오기는 끝난 것이다. 기록만 남긴다
      useRestTimerStore.getState().reset();
      try {
        onSettings?.(await settings.ensure());
      } catch (error) {
        console.error('[import] Settings 확인 실패', error);
      }
      try {
        await recover();
      } catch (error) {
        console.error('[import] 진행 중 세션 복구 실패', error);
      }
      return result;
    },
    dataManagement: {
      settings,
      exportBackup: () => runtime.exportBackup(),
      exportCsv: (target) => exportCsv(db, target, { files: platform.files }),
      prepareImport: (file) => runtime.prepareImport(file),
      applyImport: (backup, mode) => runtime.applyImport(backup, mode),
      readLastBackupAt: () => readLastBackupAt(prefs),
      readDeviceSummary: () => readDeviceDataSummary(db),
    },
  };
  return runtime;
}
