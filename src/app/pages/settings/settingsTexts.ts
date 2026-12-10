// S-16 설정·데이터 관리 문구 (T9 3.8~3.10절, 5장)
import type { ImportMode } from '@/data/importService';
import type { CsvTarget } from '@/domain/backup/csv';
import type { ImportErrorAction } from '@/domain/backup/importErrors';
import type { PersistenceStatus } from '@/platform/types';
import type { ThemePreference } from '@/ui/theme/themeController';

export const SETTINGS_TEXTS = {
  workoutSection: '운동 기록',
  restDefault: '휴식 타이머 기본값',
  restPresets: '휴식 시간 프리셋',
  weightUnit: '무게 단위',
  weightUnitValue: 'kg',
  weekStart: '주 시작 요일',
  weekStartValue: '월요일',

  displaySection: '화면',
  theme: '화면 테마',
  themeSaveFailed: '화면 테마를 저장하지 못했어요. 앱을 다시 열면 이전 테마로 보여요',

  dataSection: '데이터',
  lastBackup: '마지막 백업',
  neverBackedUp: '아직 백업하지 않았어요',
  reminderNever: '아직 백업하지 않았어요. 기기를 바꾸거나 앱을 지우면 기록이 사라져요',
  exportJson: 'JSON으로 내보내기',
  exportFailed: '내보내지 못했어요',
  exportCsv: 'CSV로 내보내기',
  csvSheetTitle: 'CSV로 내보내기',
  csvTarget: '내보낼 기록',
  csvNote: 'CSV는 스프레드시트에서 보는 용도예요. 백업·복원에는 JSON 파일을 쓰세요.',
  csvExport: '내보내기',
  csvSaved: 'CSV 파일을 저장했어요',
  csvCancelled: '내보내기를 취소했어요',
  importBackup: '백업 파일 가져오기',

  storageSection: '저장소',
  persistence: '데이터 보존',
  usage: '사용량',
  uninstallNote: '앱을 지우면 데이터도 삭제돼요.',
  storageSheetTitle: '데이터 보존',
  requestPersist: '보존 요청',
  persistGranted: '데이터 보존이 켜졌어요',
  persistDenied: '브라우저가 보존 요청을 받아들이지 않았어요. 백업을 꼭 해 주세요',

  appInfo: '앱 정보',
  appInfoVersion: '버전',
  appInfoBuild: '빌드',
  licensesTitle: '오픈소스 라이선스',
  dataSourceTitle: '기본 운동 데이터 출처',
  dataSourceBody:
    '기본 운동 목록은 외부 데이터셋을 복사하지 않고 일반적인 운동 이름과 분류로 직접 작성했어요.',

  close: '닫기',
  cancel: '취소',

  checkingFile: '파일을 확인하는 중…',
  importSheetTitle: '백업 파일 가져오기',
  exportedOn: '내보낸 날',
  importStart: '가져오기',
  importMode: '가져오는 방식',
  importModeMerge: '기존 기록은 두고, 같은 항목은 최근에 수정된 쪽을 남겨요.',
  importModeOverwrite: '기기의 데이터를 모두 지우고 파일 내용으로 바꿔요.',

  overwriteTitle: '현재 데이터를 모두 바꿀까요?',
  overwriteConfirm: '덮어쓰기',
  overwriteInProgress: '진행 중인 세션도 사라져요.',
  exportFirst: '현재 데이터 먼저 내보내기',
  exportedMark: '내보냄',

  copied: '오류 내용을 복사했어요',
  copyFailed: '오류 내용을 복사하지 못했어요',
} as const;

/** 가져오기 방식 세그먼트 (T9 3.10절 A #3). 앞쪽이 기본값 */
export const IMPORT_MODE_OPTIONS: readonly { value: ImportMode; label: string }[] = [
  { value: 'merge', label: '병합' },
  { value: 'overwrite', label: '덮어쓰기' },
];

export const THEME_OPTIONS: readonly { value: ThemePreference; label: string }[] = [
  { value: 'system', label: '시스템' },
  { value: 'light', label: '라이트' },
  { value: 'dark', label: '다크' },
];

/** CSV 대상 (T9 5.2절 `CSV 대상`, 6.1절). 기본값은 운동 기록 */
export const CSV_TARGET_OPTIONS: readonly { value: CsvTarget; label: string }[] = [
  { value: 'sets', label: '운동 기록' },
  { value: 'body', label: '체성분' },
];

/** 휴식 시간 프리셋 칩 (T9 5.2절) */
export const REST_PRESETS = [
  { value: '60', label: '60초' },
  { value: '90', label: '90초' },
  { value: '120', label: '2분' },
  { value: '180', label: '3분' },
] as const;

export function themeHint(preference: ThemePreference, applied: 'light' | 'dark'): string {
  if (preference === 'light') return '항상 밝은 화면으로 보여요';
  if (preference === 'dark') return '항상 어두운 화면으로 보여요';
  return `기기 설정을 따라요 (지금: ${applied === 'dark' ? '다크' : '라이트'})`;
}

/** 받침 있는 숫자(0 영, 3 삼, 6 육)로 끝나면 `으로`, 그 밖은 `로` */
function withEuro(text: string): string {
  return /[036]$/.test(text) ? `${text}으로` : `${text}로`;
}

/** `휴식 시간을 01:45로 바꿨어요` (T9 5.2절, AC-ST-2) */
export function restSavedText(timer: string): string {
  return `휴식 시간을 ${withEuro(timer)} 바꿨어요`;
}

export function reminderStaleText(days: number): string {
  return `마지막 백업 후 ${days}일이 지났어요`;
}

export const PERSISTENCE_LABELS: Record<PersistenceStatus, string> = {
  persisted: '보존됨',
  'not-persisted': '보존 안 됨',
  unsupported: '확인할 수 없음',
  'app-storage': '앱 저장 공간',
};

/** 저장소 안내 시트 본문 (T9 5.4절) */
export const PERSISTENCE_BODIES: Record<PersistenceStatus, string> = {
  persisted:
    '브라우저가 저장 공간이 부족해도 이 앱의 데이터를 지우지 않아요. 단, 앱(사이트 데이터)을 직접 지우면 사라지니 정기적으로 백업해 주세요.',
  'not-persisted':
    '저장 공간이 부족하면 브라우저가 이 앱의 데이터를 지울 수 있어요. 홈 화면에 앱을 설치하면 보존될 가능성이 높아요. 정기적으로 백업해 주세요.',
  unsupported: '이 환경에서는 데이터 보존 여부를 확인할 수 없어요. 정기적으로 백업해 주세요.',
  'app-storage':
    "데이터는 앱 저장 공간에 있어요. 앱을 삭제하거나 설정에서 '데이터 삭제'를 하면 사라져요. 기기를 바꿀 때는 백업 파일을 옮겨 주세요.",
};

export const IMPORT_ACTION_LABELS: Record<ImportErrorAction, string> = {
  pickAnother: '다른 파일 선택',
  copy: '오류 내용 복사',
  goToSession: '세션으로 이동',
  retry: '다시 시도',
  close: '닫기',
};

/** 앱에 들어간 주요 오픈소스와 라이선스 (T9 5.1절 #12, R-3) */
export const OPEN_SOURCE_LICENSES: readonly { name: string; license: string; url?: string }[] = [
  { name: 'React', license: 'MIT' },
  { name: 'React Router', license: 'MIT' },
  { name: 'Dexie.js', license: 'Apache-2.0' },
  { name: 'Radix UI', license: 'MIT' },
  { name: 'Recharts', license: 'MIT' },
  { name: 'Zod', license: 'MIT' },
  { name: 'date-fns', license: 'MIT' },
  { name: 'Lucide', license: 'ISC' },
  { name: 'Sonner', license: 'MIT' },
  { name: 'Pretendard', license: 'SIL OFL 1.1' },
  { name: '운동 그림(자체 제작 SVG)', license: '자체 제작', url: '/exercise-media/' },
];

/** `3.2 MB`, `1.2 GB`. 소수 첫째 자리 (T9 5.1절 #11) */
export function formatBytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

/** 파일명이 36칸을 넘으면 앞부분을 `...`으로 줄인다 (T9 3.10절 A #1) */
export function truncateFileName(name: string, max = 36): string {
  return name.length > max ? `...${name.slice(name.length - (max - 3))}` : name;
}
