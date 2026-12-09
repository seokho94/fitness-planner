import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { exportBackup } from '@/data/backupService';
import { exportCsv } from '@/data/csvExportService';
import { readDeviceDataSummary } from '@/data/deviceDataSummary';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieBodyMeasurementRepository } from '@/data/dexie/bodyMeasurementRepository';
import { DexieExerciseRepository } from '@/data/dexie/exerciseRepository';
import { DexieRoutineRepository } from '@/data/dexie/routineRepository';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { DexieSetRepository } from '@/data/dexie/setRepository';
import { DexieSettingsRepository } from '@/data/dexie/settingsRepository';
import { DexieWeeklyPlanRepository } from '@/data/dexie/weeklyPlanRepository';
import { applyImport, prepareImport } from '@/data/importService';
import { readLastBackupAt } from '@/domain/backup/lastBackup';
import { createMemoryPrefs, type LocalPrefs } from '@/domain/platform/localPrefs';
import { PlatformProvider } from '@/platform';
import { createFakePlatform, type FakePlatform } from '@/platform/fake';
import { DataManagementContext, type DataManagement } from '@/state/dataManagementContext';
import { RepositoriesContext, type AppRepositories } from '@/state/repositoriesContext';
import { createTestDb } from '@/test/db';
import { createForegroundLifecycle } from './lifecycle/foreground';
import { ForegroundContext } from './lifecycle/foregroundContext';
import { routes } from './routes';

/** 빈 테스트 DB 위의 Repository. 시드는 넣지 않는다 */
export function createTestRepositories(
  db: FitnessDb = createTestDb(),
  overrides: Partial<AppRepositories> = {},
): AppRepositories {
  return {
    exercises: new DexieExerciseRepository(db),
    routines: new DexieRoutineRepository(db),
    weeklyPlans: new DexieWeeklyPlanRepository(db),
    sessions: new DexieSessionRepository(db),
    sets: new DexieSetRepository(db),
    bodyMeasurements: new DexieBodyMeasurementRepository(db),
    ensureSeed: () => Promise.resolve(0),
    ...overrides,
  };
}

/**
 * 테스트 DB 위의 S-16 기능. 내보내기는 가짜 Platform의 files·appInfo로, 가져오기는 실제 importService로 한다.
 * `applyImport`는 runtime과 달리 커밋 뒤 마무리(타이머 초기화·세션 복구)를 하지 않는다.
 */
export function createTestDataManagement(
  db: FitnessDb,
  platform: FakePlatform,
  prefs: LocalPrefs = createMemoryPrefs(),
  overrides: Partial<DataManagement> = {},
): DataManagement {
  return {
    settings: new DexieSettingsRepository(db),
    exportBackup: () =>
      exportBackup(db, { files: platform.files, appInfo: platform.appInfo, prefs }),
    exportCsv: (target) => exportCsv(db, target, { files: platform.files }),
    prepareImport,
    applyImport: (backup) => applyImport(db, backup, 'overwrite'),
    readLastBackupAt: () => readLastBackupAt(prefs),
    readDeviceSummary: () => readDeviceDataSummary(db),
    ...overrides,
  };
}

/**
 * 앱 라우트를 메모리 라우터로 그린다. 마지막 항목에서 시작하므로 앞 항목은 앱 안 이동 기록이 된다.
 * 포그라운드 복귀 처리는 가짜 Platform의 `appState.emitForeground()`로 실행되고, `lifecycle`로도 기다릴 수 있다.
 */
export function renderAt(
  entries: string[],
  options: {
    routes?: RouteObject[];
    repositories?: AppRepositories;
    platform?: FakePlatform;
    /** 기본값: 새 테스트 DB 위의 createTestDataManagement */
    dataManagement?: DataManagement;
  } = {},
) {
  const platform = options.platform ?? createFakePlatform();
  const repositories = options.repositories ?? createTestRepositories();
  const dataManagement =
    options.dataManagement ?? createTestDataManagement(createTestDb(), platform);
  const lifecycle = createForegroundLifecycle({
    appState: platform.appState,
    db: { open: async () => undefined, isOpen: () => true },
    onDbReopenFailed: () => {},
  });
  lifecycle.start();
  const router = createMemoryRouter(options.routes ?? routes, {
    initialEntries: entries,
    initialIndex: entries.length - 1,
  });
  const result = render(
    <PlatformProvider value={platform}>
      <ForegroundContext value={lifecycle}>
        <RepositoriesContext value={repositories}>
          <DataManagementContext value={dataManagement}>
            <RouterProvider router={router} />
          </DataManagementContext>
        </RepositoriesContext>
      </ForegroundContext>
    </PlatformProvider>,
  );
  return { ...result, router, platform, repositories, dataManagement, lifecycle };
}

/** matchMedia가 없는 jsdom에서 화면 폭을 흉내 낸다. min-width 쿼리만 계산한다 */
export function setViewportWidth(width: number) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      return {
        matches: min ? width >= Number(min[1]) : false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      };
    },
  });
}

export function resetViewport() {
  Reflect.deleteProperty(window, 'matchMedia');
}
