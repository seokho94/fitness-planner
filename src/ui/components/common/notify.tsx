// 토스트 공통 래퍼 (IA 3.5절). 화면 코드는 sonner를 직접 부르지 않고 notify.*만 쓴다.
import { toast } from 'sonner';
import { ToastCard, type ToastAction, type ToastType } from './ToastCard';

export type { ToastAction } from './ToastCard';

export interface NotifyOptions {
  /** 버튼 1개까지 */
  action?: ToastAction;
  /** ms. 기본은 success·info 3000, 액션 있음 5000, error 6000 */
  duration?: number;
  /** 시간 만료, 스와이프, 닫기 버튼 */
  onDismiss?: () => void;
  /** 같은 id로 부르면 기존 토스트를 바꾼다 */
  id?: string;
}

export const TOAST_DURATION_MS = { default: 3000, withAction: 5000, error: 6000 } as const;
/** 동시에 최대 3개. 넘치면 오래된 것부터 닫는다 */
export const MAX_TOASTS = 3;
export const UNDO_LABEL = '실행 취소';
export const RETRY_LABEL = '다시 시도';
const ACTION_FAILED_MESSAGE = '작업을 완료하지 못했어요';

type ToastId = string | number;

/** 지금 떠 있는 토스트 id (오래된 순) */
const activeIds: ToastId[] = [];

function forget(id: ToastId) {
  const index = activeIds.indexOf(id);
  if (index >= 0) activeIds.splice(index, 1);
}

function defaultDuration(type: ToastType, options: NotifyOptions): number {
  if (type === 'error') return TOAST_DURATION_MS.error;
  return options.action ? TOAST_DURATION_MS.withAction : TOAST_DURATION_MS.default;
}

function show(type: ToastType, message: string, options: NotifyOptions = {}): ToastId {
  const onClosed = (toastId: ToastId) => {
    forget(toastId);
    options.onDismiss?.();
  };
  const id = toast.custom(
    (toastId) => (
      <ToastCard
        type={type}
        message={message}
        action={options.action}
        onClose={() => toast.dismiss(toastId)}
        onActionError={() => show('error', ACTION_FAILED_MESSAGE)}
      />
    ),
    {
      id: options.id,
      duration: options.duration ?? defaultDuration(type, options),
      onDismiss: (t) => onClosed(t.id),
      onAutoClose: (t) => onClosed(t.id),
    },
  );
  if (!activeIds.includes(id)) activeIds.push(id);
  while (activeIds.length > MAX_TOASTS) {
    const oldest = activeIds.shift();
    if (oldest !== undefined) toast.dismiss(oldest);
  }
  return id;
}

export const notify = {
  success: (message: string, options?: NotifyOptions) => show('success', message, options),
  info: (message: string, options?: NotifyOptions) => show('info', message, options),
  error: (message: string, options?: NotifyOptions) => show('error', message, options),
  /** 삭제·취소 뒤 `실행 취소` 토스트(5초, IA 5.4절) */
  undoable: (message: string, onUndo: ToastAction['onClick'], options?: NotifyOptions) =>
    show('success', message, { ...options, action: { label: UNDO_LABEL, onClick: onUndo } }),
  /** id가 없으면 모두 닫는다 */
  dismiss: (id?: ToastId) => {
    if (id === undefined) activeIds.length = 0;
    else forget(id);
    toast.dismiss(id);
  },
};
