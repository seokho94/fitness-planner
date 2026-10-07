// Platform 인터페이스 (docs/1.architectur/mvp-design/platform-interface.md 3장)
// 이 파일은 플랫폼 API를 import하지 않는다.

export type Unsubscribe = () => void;
export type PlatformKind = 'web' | 'android';

/** 모든 포트를 묶은 최상위 객체. 화면은 usePlatform()으로 받는다. */
export interface Platform {
  readonly kind: PlatformKind;
  /** LC 2장 6단계. 리스너 등록, 알림 채널 만들기. 실패해도 reject하지 않는다. */
  init(): Promise<void>;

  backButton: BackButtonPort;
  appState: AppStatePort;
  notifications: NotificationPort;
  haptics: HapticsPort;
  sound: SoundPort;
  wakeLock: WakeLockPort;
  files: FilePort;
  storage: StoragePersistencePort;
  appInfo: AppInfoPort;
  systemUi: SystemUiPort;
}

// ---------------------------------------------------------------------------
// 3.1 뒤로 가기 (IA 2.4절)

/** 'handled'를 돌려주면 다음 핸들러로 넘기지 않는다. */
export type BackHandler = () => 'handled' | 'pass';

export interface BackButtonPort {
  /** 하드웨어 뒤로 버튼(Android)을 구독한다. 나중에 등록한 핸들러가 먼저 불린다(스택). */
  onBack(handler: BackHandler): Unsubscribe;
  /** 앱을 종료한다. 홈에서 뒤로 눌렀을 때만 쓴다. */
  exitApp(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 앱 상태 (LC 6장)

export interface AppStatePort {
  onForeground(cb: () => void): Unsubscribe;
  onBackground(cb: () => void): Unsubscribe;
}

// ---------------------------------------------------------------------------
// 3.2 로컬 알림 (T6 AN-1~8)

export type NotificationPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface ScheduleNotificationInput {
  /** 정수. 같은 id로 다시 예약하면 기존 예약을 바꾼다(AN-2). */
  id: number;
  at: Date;
  title: string;
  body: string;
  channelId: 'rest-timer';
  /** 알림을 눌렀을 때 이동할 앱 내부 경로. 예: '/workout' (AN-6) */
  route?: string;
}

export interface NotificationPort {
  permissionState(): Promise<NotificationPermission>;
  /** 시스템 권한 창을 띄운다. 'unsupported'면 창 없이 'unsupported'. */
  requestPermission(): Promise<NotificationPermission>;
  /** 권한이 'granted'가 아니면 아무 일도 하지 않고 false. */
  schedule(input: ScheduleNotificationInput): Promise<boolean>;
  /** 없으면 아무 일도 하지 않는다. */
  cancel(id: number): Promise<void>;
  /** 알림을 눌러 앱이 열리거나 돌아왔을 때. 콜드 스타트 탭도 init() 후 한 번 전달한다. */
  onTap(cb: (route: string | undefined) => void): Unsubscribe;
}

// ---------------------------------------------------------------------------
// 3.3 진동·알림음 (T6 AN-9, 웹 타이머)

export type ImpactStyle = 'light' | 'medium' | 'heavy';

export interface HapticsPort {
  /** 진동. 지원하지 않거나 기기가 무음이면 아무 일도 하지 않는다. */
  vibrate(durationMs: number): Promise<void>;
  /** 짧은 촉각 피드백(세트 완료 등 선택 사용). */
  impact(style: ImpactStyle): Promise<void>;
}

export interface SoundPort {
  /** 짧은 알림음 1회. 사용자 제스처 전이라 재생이 막히면 조용히 넘어간다. */
  playAlert(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 3.4 화면 꺼짐 방지 (E-15, T6 7장)

export interface WakeLockPort {
  isSupported(): boolean;
  /** 화면이 꺼지지 않게 한다. 이미 켜져 있으면 아무 일도 하지 않는다. */
  keepAwake(): Promise<void>;
  /** 해제. 켜져 있지 않으면 아무 일도 하지 않는다. */
  allowSleep(): Promise<void>;
}

// ---------------------------------------------------------------------------
// 3.5 파일 저장·공유 (T9 4장의 FilePort와 같음)

export interface ExportFileInput {
  /** T9 2.4절 규칙 */
  fileName: string;
  mimeType: 'application/json' | 'text/csv';
  /** UTF-8. CSV는 BOM 포함 */
  content: string;
}

export type ExportResult = 'saved' | 'shared' | 'cancelled';

export interface FilePort {
  exportFile(input: ExportFileInput): Promise<ExportResult>;
  /** 취소하면 null */
  pickImportFile(): Promise<File | null>;
}

// ---------------------------------------------------------------------------
// 3.6 저장소 보존 (T9 5.4절)

/** 'app-storage': Android 앱. 브라우저 보존 개념 대신 앱 저장 공간 문구를 쓴다. */
export type PersistenceStatus = 'persisted' | 'not-persisted' | 'unsupported' | 'app-storage';

export interface StorageEstimate {
  usageBytes: number;
  quotaBytes: number;
}

export interface StoragePersistencePort {
  status(): Promise<PersistenceStatus>;
  /** navigator.storage.persist() 1회. 허용되면 true. 지원하지 않으면 false. */
  requestPersist(): Promise<boolean>;
  /** 사용량. 지원하지 않으면 null(T9 5.1절 #11 줄 숨김). */
  estimate(): Promise<StorageEstimate | null>;
}

// ---------------------------------------------------------------------------
// 3.7 앱 정보 (T9 5.1절 #12)

export interface AppInfo {
  /** 예: '0.1.0' */
  version: string;
  /** 웹: 커밋 해시 앞 7자리, Android: versionCode */
  build: string;
  platform: PlatformKind;
}

export interface AppInfoPort {
  get(): Promise<AppInfo>;
}

// ---------------------------------------------------------------------------
// 3.8 상태 바·안전 영역·스플래시

/** CSS px */
export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type StatusBarStyle = 'light' | 'dark';

export interface SystemUiPort {
  /** 'light' = 밝은 배경 + 어두운 아이콘 */
  setStatusBarStyle(style: StatusBarStyle): Promise<void>;
  /** CSS 변수 --fp-safe-top 등에 쓸 값. 기본은 env(safe-area-inset-*)와 같다. */
  getSafeAreaInsets(): Promise<SafeAreaInsets>;
  /** 부트가 끝나면 네이티브 스플래시를 숨긴다(LC 2.1절). */
  hideSplash(): Promise<void>;
}
