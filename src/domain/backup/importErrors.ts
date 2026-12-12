// 가져오기 오류 코드와 화면 문구 (T9 3.8절, 3.10절 C~E)
import { BACKUP_TABLE_LABELS } from './fieldLabels';
import { BACKUP_TABLE_NAMES, type BackupTableName } from './schema';

export const IMPORT_ERROR_CODES = [
  'FILE_TOO_LARGE',
  'NOT_JSON',
  'NOT_BACKUP',
  'VERSION_INVALID',
  'VERSION_TOO_NEW',
  'MIGRATION_FAILED',
  'RECORD_INVALID',
  'INTEGRITY',
  'SESSION_IN_PROGRESS',
  'QUOTA_EXCEEDED',
  'WRITE_FAILED',
] as const;
export type ImportErrorCode = (typeof IMPORT_ERROR_CODES)[number];

/** 모아 두는 레코드 오류 상한 (T9 3.1절 6-1단계) */
export const MAX_IMPORT_ISSUES = 1000;
/** 오류 시트에 보이는 줄 수 (T9 3.5절) */
export const VISIBLE_IMPORT_ISSUES = 20;

/** 레코드 오류 1건. 테이블 전체에 걸친 오류(목록 없음, counts 불일치)는 index가 null이다 */
export interface ImportIssue {
  table: BackupTableName;
  /** 0부터. 화면에는 1을 더해 보인다 */
  index: number | null;
  id: string | null;
  /** `weight`, `secondaryMuscles.0`처럼 점으로 이은 필드 경로. 레코드 전체면 빈 문자열 */
  path: string;
  /** 화면 문구 (`중량은 1000 이하여야 해요`) */
  message: string;
  /** `오류 내용 복사`에 넣는 원문. Zod issue 메시지 또는 화면 문구 */
  detail: string;
}

export interface ImportErrorInfo {
  issues?: readonly ImportIssue[];
  /** RECORD_INVALID: 파일의 전체 레코드 수(T)와 오류가 있는 레코드 수(N) */
  totalRecords?: number;
  invalidRecords?: number;
  /** VERSION_TOO_NEW: 파일 버전과 이 앱 버전 */
  fileVersion?: number;
  appVersion?: number;
  /** 복사 텍스트 머리말. 봉투를 읽은 뒤의 오류에만 있다 */
  schemaVersion?: number;
  exportedAt?: string;
  cause?: unknown;
}

/** 가져오기 실패. 어떤 단계에서 나도 DB는 바뀌지 않은 상태다(T9 3.5·3.6절) */
export class ImportError extends Error {
  readonly code: ImportErrorCode;
  readonly issues: readonly ImportIssue[];
  readonly totalRecords: number | null;
  readonly invalidRecords: number | null;
  readonly fileVersion: number | null;
  readonly appVersion: number | null;
  readonly schemaVersion: number | null;
  readonly exportedAt: string | null;

  constructor(code: ImportErrorCode, info: ImportErrorInfo = {}) {
    super(code, { cause: info.cause });
    this.name = 'ImportError';
    this.code = code;
    this.issues = info.issues ?? [];
    this.totalRecords = info.totalRecords ?? null;
    this.invalidRecords = info.invalidRecords ?? null;
    this.fileVersion = info.fileVersion ?? null;
    this.appVersion = info.appVersion ?? null;
    this.schemaVersion = info.schemaVersion ?? null;
    this.exportedAt = info.exportedAt ?? null;
  }
}

export function isImportError(error: unknown): error is ImportError {
  return error instanceof ImportError;
}

/** 오류 시트 버튼 (T9 3.8절 "버튼" 열). `close`는 항상 마지막이다 */
export type ImportErrorAction = 'pickAnother' | 'copy' | 'goToSession' | 'retry' | 'close';

export const IMPORT_ERROR_TITLE = '가져오지 못했어요';
/** 오류 시트에 항상 함께 쓰는 문장 (T9 3.8절) */
export const IMPORT_UNCHANGED_TEXT = '기존 데이터는 바뀌지 않았어요.';

const NOT_BACKUP_MESSAGE =
  '이 앱의 백업 파일이 아니에요. JSON으로 내보내기로 만든 파일을 선택해 주세요.';

const ACTIONS: Record<ImportErrorCode, readonly ImportErrorAction[]> = {
  FILE_TOO_LARGE: ['pickAnother', 'close'],
  NOT_JSON: ['pickAnother', 'close'],
  NOT_BACKUP: ['pickAnother', 'close'],
  VERSION_INVALID: ['pickAnother', 'close'],
  VERSION_TOO_NEW: ['close'],
  MIGRATION_FAILED: ['copy', 'close'],
  RECORD_INVALID: ['copy', 'close'],
  INTEGRITY: ['copy', 'close'],
  SESSION_IN_PROGRESS: ['goToSession', 'close'],
  QUOTA_EXCEEDED: ['close'],
  WRITE_FAILED: ['retry', 'close'],
};

const formatCount = (n: number) => n.toLocaleString('ko-KR');

/** 3.8절 "메시지" 열 */
export function importErrorMessage(error: ImportError): string {
  switch (error.code) {
    case 'FILE_TOO_LARGE':
      return '파일이 너무 커요(최대 50 MB).';
    case 'NOT_JSON':
    case 'NOT_BACKUP':
      return NOT_BACKUP_MESSAGE;
    case 'VERSION_INVALID':
      return '파일의 버전 정보가 올바르지 않아요.';
    case 'VERSION_TOO_NEW':
      return `더 새로운 앱에서 만든 파일이에요. 앱을 최신 버전으로 업데이트한 뒤 다시 가져와 주세요. (파일 버전 ${error.fileVersion ?? '?'} / 이 앱 버전 ${error.appVersion ?? '?'})`;
    case 'MIGRATION_FAILED':
      return '이전 버전 파일을 변환하지 못했어요.';
    case 'RECORD_INVALID':
      return `레코드 ${formatCount(error.totalRecords ?? 0)}개 중 ${formatCount(error.invalidRecords ?? 0)}개에 오류가 있어요.`;
    case 'INTEGRITY':
      return '파일 안 데이터가 서로 맞지 않아요.';
    case 'SESSION_IN_PROGRESS':
      return '진행 중인 운동 세션이 있어요. 세션을 끝내거나 취소한 뒤 다시 가져와 주세요.';
    case 'QUOTA_EXCEEDED':
      return '저장 공간이 부족해 가져오지 못했어요.';
    case 'WRITE_FAILED':
      return '가져오는 중 문제가 생겼어요. 다시 시도해 주세요.';
  }
}

/** 오류 목록 한 줄: `- 812번째: 중량은 1000 이하여야 해요` (T9 3.8절) */
export function formatIssueLine(issue: ImportIssue): string {
  if (issue.index === null) return `- ${issue.message}`;
  return `- ${formatCount(issue.index + 1)}번째: ${issue.message}`;
}

export interface ImportIssueGroup {
  table: BackupTableName;
  /** `세트 (workoutSets)` */
  title: string;
  lines: string[];
}

export interface ImportErrorView {
  code: ImportErrorCode;
  title: string;
  message: string;
  unchangedText: string;
  /** 테이블별로 묶은 처음 20건 (T9 3.10절 E #1) */
  groups: ImportIssueGroup[];
  /** 화면에 보이지 않은 오류 수. 0보다 크면 마지막에 `외 N건` */
  hiddenCount: number;
  actions: readonly ImportErrorAction[];
}

/** 오류 시트(3.10절 C~E)에 그릴 내용 */
export function importErrorView(error: ImportError): ImportErrorView {
  const visible = error.issues.slice(0, VISIBLE_IMPORT_ISSUES);
  const groups: ImportIssueGroup[] = [];
  for (const table of BACKUP_TABLE_NAMES) {
    const lines = visible.filter((issue) => issue.table === table).map(formatIssueLine);
    if (lines.length > 0) {
      groups.push({ table, title: `${BACKUP_TABLE_LABELS[table]} (${table})`, lines });
    }
  }
  return {
    code: error.code,
    title: IMPORT_ERROR_TITLE,
    message: importErrorMessage(error),
    unchangedText: IMPORT_UNCHANGED_TEXT,
    groups,
    hiddenCount: error.issues.length - visible.length,
    actions: ACTIONS[error.code],
  };
}

/** `외 N건` */
export function hiddenIssuesText(hiddenCount: number): string {
  return `외 ${formatCount(hiddenCount)}건`;
}

/**
 * `오류 내용 복사` 텍스트 (T9 3.8절). 모은 오류 전부(최대 1,000건)를 넣는다.
 * `[가져오기 오류] RECORD_INVALID  schemaVersion=1  exportedAt=…` 다음 줄부터 `workoutSets[811] id=… weight: …`
 */
export function importErrorCopyText(error: ImportError): string {
  const head = [`[가져오기 오류] ${error.code}`];
  if (error.schemaVersion !== null) head.push(`schemaVersion=${error.schemaVersion}`);
  if (error.exportedAt !== null) head.push(`exportedAt=${error.exportedAt}`);
  const lines = error.issues.map((issue) => {
    const location = issue.index === null ? issue.table : `${issue.table}[${issue.index}]`;
    const id = issue.id === null ? '' : ` id=${issue.id}`;
    const path = issue.path === '' ? '' : `${issue.path}: `;
    return `${location}${id} ${path}${issue.detail}`;
  });
  return [head.join('  '), ...lines].join('\n');
}
