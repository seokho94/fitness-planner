// 스플래시·장애 화면 문구 (LC 3장, 4장)
import type { FatalReason } from '../bootstrap';

/** 시작 후 이 시간이 지나도 부트가 끝나지 않으면 "불러오는 중..."을 보인다 (LC 3.1절) */
export const SPLASH_MESSAGE_DELAY_MS = 1000;

export const SPLASH_MESSAGES = {
  loading: '불러오는 중...',
  upgrading: '데이터를 새 버전에 맞추는 중...',
} as const;

export const BOOT_ACTIONS = {
  retry: '다시 시도',
  reload: '새로고침',
  export: '백업 내보내기',
  continue: '계속 사용',
} as const;

export interface FaultText {
  title: string;
  body: string;
}

/** 화면 A·B·C와 변형 (LC 4.2~4.4절) */
export const FATAL_TEXTS: Record<FatalReason, FaultText> = {
  IDB_UNAVAILABLE: {
    title: '저장 공간을 쓸 수 없어요',
    body: '이 브라우저에서는 기록을 저장할 수 없어요. 사생활 보호(시크릿) 모드나 사이트 데이터 차단을 끄고 다시 열어 주세요.',
  },
  OPEN_FAILED: {
    title: '데이터를 열지 못했어요',
    body: '기록을 불러오는 중 문제가 생겼어요. 기록은 기기에 그대로 남아 있어요. 다시 시도해도 안 되면 기기를 다시 켜 보거나 백업을 내보내 주세요.',
  },
  DB_TOO_NEW: {
    title: '앱을 새로 고쳐 주세요',
    body: '이 기기의 데이터가 더 새로운 버전의 앱으로 저장돼 있어요. 새로고침해서 최신 버전을 받아 주세요.',
  },
  OPEN_TIMEOUT: {
    title: '데이터를 여는 데 오래 걸려요',
    body: '다른 탭이나 창에 이 앱이 열려 있으면 닫고 다시 시도해 주세요.',
  },
  UPGRADE_FAILED: {
    title: '앱 업데이트를 마치지 못했어요',
    body: '새 버전에 맞게 데이터를 바꾸다가 멈췄어요. 기록은 이전 상태 그대로 남아 있어요. 먼저 백업을 내보낸 뒤 다시 시도해 주세요.',
  },
  UPGRADE_QUOTA: {
    title: '업데이트할 공간이 부족해요',
    body: '기기의 저장 공간이 부족해 데이터를 새 버전에 맞추지 못했어요. 기록은 그대로 있어요. 공간을 확보한 뒤 다시 시도해 주세요.',
  },
};

/** 화면 A, Android 본문 (LC 4.2절 #2) */
export const IDB_UNAVAILABLE_ANDROID_BODY =
  '기기에서 데이터를 저장할 수 없어요. 앱을 다시 시작해 주세요.';

/** 화면 D (LC 4.5절) */
export const BLOCKED_TEXT: FaultText = {
  title: '다른 탭을 닫아 주세요',
  body: '이 앱이 다른 탭이나 창에서 이전 버전으로 열려 있어 업데이트를 할 수 없어요. 다른 탭을 모두 닫으면 자동으로 계속돼요.',
};

/** 화면 D' (LC 4.6절) */
export const OUTDATED_TEXT: FaultText = {
  title: '새 버전으로 바뀌었어요',
  body: '다른 탭에서 앱이 새 버전으로 업데이트됐어요. 이 탭은 더 이상 저장할 수 없으니 새로고침해 주세요.',
};

/** 화면 E (LC 4.7절). 제목은 IA 5.5절 용량 부족 문구와 같은 뜻 */
export const STORAGE_WARNING_TEXT: FaultText = {
  title: '저장 공간이 부족해요',
  body: '기기의 저장 공간이 부족해 새 기록을 저장하지 못할 수 있어요. 데이터를 내보낸 뒤 공간을 확보해 주세요.',
};

export const EXPORT_FAILED_MESSAGE = '백업을 내보내지 못했어요';
