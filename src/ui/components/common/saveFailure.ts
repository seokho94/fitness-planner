// 저장 실패 처리 (IA 5.5절). 로컬 DB(IndexedDB) 저장도 실패할 수 있다.
import { DomainError } from '@/domain/errors';
import { notify, RETRY_LABEL } from './notify';

export const SAVE_FAILURE_MESSAGES = {
  generic: '저장하지 못했어요',
  quota: '저장 공간이 부족해요. 데이터를 내보낸 뒤 공간을 확보해 주세요',
} as const;
export const OPEN_SETTINGS_LABEL = '설정으로';

/** quota: 용량 부족, domain: 도메인 규칙 위반(문구를 그대로 보여 준다), unknown: 그 밖의 오류 */
export type SaveFailureKind = 'quota' | 'domain' | 'unknown';

/** 브라우저별 용량 초과 오류 이름 */
const QUOTA_ERROR_NAMES = new Set([
  'QuotaExceededError',
  'NS_ERROR_DOM_QUOTA_REACHED',
  'NS_ERROR_FILE_NO_DEVICE_SPACE',
]);
/** DOMException.QUOTA_EXCEEDED_ERR */
const QUOTA_EXCEEDED_CODE = 22;
const MAX_CHAIN_DEPTH = 5;

type ErrorLike = { name?: unknown; code?: unknown; inner?: unknown; cause?: unknown };

/** 오류와 그 원인들. Dexie는 원래 오류를 `inner`에, 표준 오류는 `cause`에 담는다. */
function errorChain(error: unknown): ErrorLike[] {
  const chain: ErrorLike[] = [];
  let current = error;
  while (typeof current === 'object' && current !== null && chain.length < MAX_CHAIN_DEPTH) {
    const item = current as ErrorLike;
    chain.push(item);
    current = item.inner ?? item.cause;
  }
  return chain;
}

/** 용량 초과(`QuotaExceededError`)인지. Dexie가 감싼 오류도 찾는다. */
export function isQuotaExceededError(error: unknown): boolean {
  return errorChain(error).some(
    (item) =>
      (typeof item.name === 'string' && QUOTA_ERROR_NAMES.has(item.name)) ||
      (item instanceof DOMException && item.code === QUOTA_EXCEEDED_CODE),
  );
}

export function classifySaveError(error: unknown): SaveFailureKind {
  if (isQuotaExceededError(error)) return 'quota';
  if (error instanceof DomainError) return 'domain';
  return 'unknown';
}

export interface SaveFailureOptions {
  /** `다시 시도` 액션. 없으면 버튼을 두지 않는다 */
  onRetry?: () => void | Promise<void>;
  /** 용량 부족 시 `설정으로` 액션(S-16 이동) */
  onOpenSettings?: () => void;
}

/**
 * 저장 실패를 알린다. 기술 정보는 콘솔에만 남기고 화면에는 정해진 문구만 보인다.
 * 입력 값 유지·화면 머무르기·저장 버튼 다시 활성은 호출한 화면이 한다.
 */
export function notifySaveFailure(
  error: unknown,
  options: SaveFailureOptions = {},
): SaveFailureKind {
  console.error(error);
  const kind = classifySaveError(error);
  switch (kind) {
    case 'quota':
      notify.error(SAVE_FAILURE_MESSAGES.quota, {
        action: options.onOpenSettings && {
          label: OPEN_SETTINGS_LABEL,
          onClick: options.onOpenSettings,
        },
      });
      break;
    case 'domain':
      // 도메인 오류 문구는 사용자용으로 쓰였다(errors.ts). 다시 시도해도 같은 결과라 버튼을 두지 않는다.
      notify.error((error as DomainError).message);
      break;
    case 'unknown':
      notify.error(SAVE_FAILURE_MESSAGES.generic, {
        action: options.onRetry && { label: RETRY_LABEL, onClick: options.onRetry },
      });
  }
  return kind;
}

export type SaveResult<T> = { ok: true; value: T } | { ok: false; kind: SaveFailureKind };

/**
 * 저장을 실행하고 실패하면 notifySaveFailure로 알린다. 예외를 다시 던지지 않는다.
 * 예: `const result = await runSave(() => repo.save(input), { onRetry: submit }); if (result.ok) navigate(-1);`
 */
export async function runSave<T>(
  save: () => Promise<T>,
  options?: SaveFailureOptions,
): Promise<SaveResult<T>> {
  try {
    return { ok: true, value: await save() };
  } catch (error) {
    return { ok: false, kind: notifySaveFailure(error, options) };
  }
}
