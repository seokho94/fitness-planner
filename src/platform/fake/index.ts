// 테스트 전용 가짜 Platform (PI 8장). 실제 부수효과(타이머, DOM, 파일, 진동)를 만들지 않는다.
import type {
  AppInfo,
  AppInfoPort,
  AppStatePort,
  BackButtonPort,
  BackHandler,
  ExportFileInput,
  ExportResult,
  FilePort,
  HapticsPort,
  ImpactStyle,
  NotificationPermission,
  NotificationPort,
  PersistenceStatus,
  Platform,
  PlatformKind,
  SafeAreaInsets,
  ScheduleNotificationInput,
  SoundPort,
  StatusBarStyle,
  StorageEstimate,
  StoragePersistencePort,
  SystemUiPort,
  Unsubscribe,
  WakeLockPort,
} from '../types';

/** failOn에 넣을 수 있는 비동기 메서드 이름(FK-6) */
export type FakeFailableMethod =
  | 'init'
  | 'backButton.exitApp'
  | 'notifications.permissionState'
  | 'notifications.requestPermission'
  | 'notifications.schedule'
  | 'notifications.cancel'
  | 'haptics.vibrate'
  | 'haptics.impact'
  | 'sound.playAlert'
  | 'wakeLock.keepAwake'
  | 'wakeLock.allowSleep'
  | 'files.exportFile'
  | 'files.pickImportFile'
  | 'storage.status'
  | 'storage.requestPersist'
  | 'storage.estimate'
  | 'appInfo.get'
  | 'systemUi.setStatusBarStyle'
  | 'systemUi.getSafeAreaInsets'
  | 'systemUi.hideSplash';

/** 결과값 옵션(FK-3). 기본값은 "모두 지원·허용" 상태다. */
export interface FakePlatformOptions {
  kind?: PlatformKind;
  /** permissionState() 초기값. 기본 'granted' */
  notificationPermission?: NotificationPermission;
  /** 'prompt'에서 requestPermission()을 불렀을 때 바뀔 값. 기본 'granted' */
  requestPermissionResult?: NotificationPermission;
  /** 기본 'saved' */
  exportResult?: ExportResult;
  /** pickImportFile() 결과. 기본 null(취소) */
  importFile?: File | null;
  /** storage.status() 초기값. 기본 'not-persisted' */
  persistence?: PersistenceStatus;
  /** storage.requestPersist() 결과. 기본 true(허용되면 status가 'persisted'로 바뀐다) */
  persistResult?: boolean;
  /** 기본 { usageBytes: 0, quotaBytes: 1GB } */
  estimate?: StorageEstimate | null;
  /** 기본 true */
  wakeLockSupported?: boolean;
  appInfo?: Partial<AppInfo>;
  safeAreaInsets?: SafeAreaInsets;
  /** 이 메서드들은 호출을 기록한 뒤 reject한다(FK-6). */
  failOn?: FakeFailableMethod[];
}

export interface FakeBackButtonPort extends BackButtonPort {
  /** 스택 위(마지막 등록)부터 핸들러를 부르고, 모두 'pass'면 기본 동작 횟수를 올린다. */
  press(): void;
  /** 모든 핸들러가 'pass'여서 기본 동작(IA 2.4절)이 실행된 횟수 */
  defaultActions: number;
  exited: boolean;
}

export interface FakeAppStatePort extends AppStatePort {
  emitForeground(): void;
  emitBackground(): void;
}

export interface FakeNotificationPort extends NotificationPort {
  /** 현재 권한. 테스트가 바꿀 수 있다(예: OS 설정에서 켠 상황, NP-7). */
  permission: NotificationPermission;
  /** 현재 예약 목록(같은 id는 하나만) */
  scheduled: ScheduleNotificationInput[];
  /** requestPermission() 호출 횟수 */
  requested: number;
  emitTap(route?: string): void;
}

export interface FakeHapticsPort extends HapticsPort {
  vibrations: number[];
  impacts: ImpactStyle[];
}

export interface FakeSoundPort extends SoundPort {
  played: number;
}

export interface FakeWakeLockPort extends WakeLockPort {
  supported: boolean;
  awake: boolean;
}

export interface FakeFilePort extends FilePort {
  exported: ExportFileInput[];
  exportResult: ExportResult;
  importFile: File | null;
}

export interface FakeStoragePort extends StoragePersistencePort {
  persistence: PersistenceStatus;
  persistResult: boolean;
  /** requestPersist() 호출 횟수(= navigator.storage.persist 호출 횟수에 해당) */
  persistRequests: number;
  estimateValue: StorageEstimate | null;
}

export interface FakeAppInfoPort extends AppInfoPort {
  info: AppInfo;
}

export interface FakeSystemUiPort extends SystemUiPort {
  statusBarStyle: StatusBarStyle | null;
  insets: SafeAreaInsets;
  splashHidden: boolean;
}

export interface FakePlatform extends Platform {
  /** 모든 메서드 호출 기록. 예: 'notifications.schedule' (FK-2) */
  calls: string[];
  initialized: boolean;
  backButton: FakeBackButtonPort;
  appState: FakeAppStatePort;
  notifications: FakeNotificationPort;
  haptics: FakeHapticsPort;
  sound: FakeSoundPort;
  wakeLock: FakeWakeLockPort;
  files: FakeFilePort;
  storage: FakeStoragePort;
  appInfo: FakeAppInfoPort;
  systemUi: FakeSystemUiPort;
}

/** 테스트마다 새로 만든다(FK-7). */
export function createFakePlatform(options: FakePlatformOptions = {}): FakePlatform {
  const kind = options.kind ?? 'web';
  const failOn = new Set<string>(options.failOn ?? []);
  const calls: string[] = [];

  /** 호출을 기록하고, failOn에 있으면 reject한다. */
  const run = async <T>(name: FakeFailableMethod, fn: () => T): Promise<T> => {
    calls.push(name);
    if (failOn.has(name)) throw new Error(`[fake] ${name} 실패`);
    return fn();
  };

  const subscribe = <T>(list: T[], item: T, name: string): Unsubscribe => {
    calls.push(name);
    list.push(item);
    return () => {
      const index = list.lastIndexOf(item);
      if (index >= 0) list.splice(index, 1);
    };
  };

  // --- backButton
  const backHandlers: BackHandler[] = [];
  const backButton: FakeBackButtonPort = {
    defaultActions: 0,
    exited: false,
    onBack: (handler) => subscribe(backHandlers, handler, 'backButton.onBack'),
    exitApp: () =>
      run('backButton.exitApp', () => {
        backButton.exited = true;
      }),
    press() {
      for (const handler of [...backHandlers].reverse()) {
        if (handler() === 'handled') return;
      }
      backButton.defaultActions += 1;
    },
  };

  // --- appState
  const foreground: Array<() => void> = [];
  const background: Array<() => void> = [];
  const appState: FakeAppStatePort = {
    onForeground: (cb) => subscribe(foreground, cb, 'appState.onForeground'),
    onBackground: (cb) => subscribe(background, cb, 'appState.onBackground'),
    emitForeground: () => [...foreground].forEach((cb) => cb()),
    emitBackground: () => [...background].forEach((cb) => cb()),
  };

  // --- notifications
  const tapListeners: Array<(route: string | undefined) => void> = [];
  const requestPermissionResult = options.requestPermissionResult ?? 'granted';
  const notifications: FakeNotificationPort = {
    permission: options.notificationPermission ?? 'granted',
    scheduled: [],
    requested: 0,
    permissionState: () => run('notifications.permissionState', () => notifications.permission),
    requestPermission: () =>
      run('notifications.requestPermission', () => {
        notifications.requested += 1;
        if (notifications.permission === 'prompt') {
          notifications.permission = requestPermissionResult;
        }
        return notifications.permission;
      }),
    schedule: (input) =>
      run('notifications.schedule', () => {
        if (notifications.permission !== 'granted') return false;
        notifications.scheduled = [
          ...notifications.scheduled.filter((n) => n.id !== input.id),
          { ...input },
        ];
        return true;
      }),
    cancel: (id) =>
      run('notifications.cancel', () => {
        notifications.scheduled = notifications.scheduled.filter((n) => n.id !== id);
      }),
    onTap: (cb) => subscribe(tapListeners, cb, 'notifications.onTap'),
    emitTap: (route) => [...tapListeners].forEach((cb) => cb(route)),
  };

  // --- haptics, sound
  const haptics: FakeHapticsPort = {
    vibrations: [],
    impacts: [],
    vibrate: (durationMs) =>
      run('haptics.vibrate', () => {
        haptics.vibrations.push(durationMs);
      }),
    impact: (style) =>
      run('haptics.impact', () => {
        haptics.impacts.push(style);
      }),
  };

  const sound: FakeSoundPort = {
    played: 0,
    playAlert: () =>
      run('sound.playAlert', () => {
        sound.played += 1;
      }),
  };

  // --- wakeLock
  const wakeLock: FakeWakeLockPort = {
    supported: options.wakeLockSupported ?? true,
    awake: false,
    isSupported: () => {
      calls.push('wakeLock.isSupported');
      return wakeLock.supported;
    },
    keepAwake: () =>
      run('wakeLock.keepAwake', () => {
        if (wakeLock.supported) wakeLock.awake = true;
      }),
    allowSleep: () =>
      run('wakeLock.allowSleep', () => {
        wakeLock.awake = false;
      }),
  };

  // --- files
  const files: FakeFilePort = {
    exported: [],
    exportResult: options.exportResult ?? 'saved',
    importFile: options.importFile ?? null,
    exportFile: (input) =>
      run('files.exportFile', () => {
        files.exported.push({ ...input });
        return files.exportResult;
      }),
    pickImportFile: () => run('files.pickImportFile', () => files.importFile),
  };

  // --- storage
  const storage: FakeStoragePort = {
    persistence: options.persistence ?? 'not-persisted',
    persistResult: options.persistResult ?? true,
    persistRequests: 0,
    estimateValue:
      options.estimate === undefined ? { usageBytes: 0, quotaBytes: 1024 ** 3 } : options.estimate,
    status: () => run('storage.status', () => storage.persistence),
    requestPersist: () =>
      run('storage.requestPersist', () => {
        storage.persistRequests += 1;
        if (storage.persistence === 'unsupported') return false;
        if (storage.persistResult && storage.persistence === 'not-persisted') {
          storage.persistence = 'persisted';
        }
        return storage.persistResult;
      }),
    estimate: () =>
      run('storage.estimate', () => (storage.estimateValue ? { ...storage.estimateValue } : null)),
  };

  // --- appInfo
  const appInfo: FakeAppInfoPort = {
    info: { version: '0.0.0-test', build: 'test', platform: kind, ...options.appInfo },
    get: () => run('appInfo.get', () => ({ ...appInfo.info })),
  };

  // --- systemUi
  const systemUi: FakeSystemUiPort = {
    statusBarStyle: null,
    insets: options.safeAreaInsets ?? { top: 0, right: 0, bottom: 0, left: 0 },
    splashHidden: false,
    setStatusBarStyle: (style) =>
      run('systemUi.setStatusBarStyle', () => {
        systemUi.statusBarStyle = style;
      }),
    getSafeAreaInsets: () => run('systemUi.getSafeAreaInsets', () => ({ ...systemUi.insets })),
    hideSplash: () =>
      run('systemUi.hideSplash', () => {
        systemUi.splashHidden = true;
      }),
  };

  // 타입 주석으로 Platform 전체 구현을 검사한다(FK-1).
  const platform: FakePlatform = {
    kind,
    calls,
    initialized: false,
    init: () =>
      run('init', () => {
        platform.initialized = true;
      }),
    backButton,
    appState,
    notifications,
    haptics,
    sound,
    wakeLock,
    files,
    storage,
    appInfo,
    systemUi,
  };

  return platform;
}
