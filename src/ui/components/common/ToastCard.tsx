import {
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { useDelayedFlag } from './useDelayedFlag';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastAction {
  /** '실행 취소' | '다시 시도' | 그 밖의 동작 이름 */
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastCardProps {
  type: ToastType;
  message: string;
  action?: ToastAction;
  /** 토스트를 닫는다(닫기 버튼, 액션 실행 후) */
  onClose: () => void;
  /** 액션이 실패했을 때. 결과는 새 토스트로 알린다(IA 3.5절) */
  onActionError?: (error: unknown) => void;
}

const ICONS = {
  success: { Icon: CircleCheckIcon, className: 'text-success' },
  info: { Icon: InfoIcon, className: 'text-info' },
  error: { Icon: TriangleAlertIcon, className: 'text-destructive' },
} as const;

/** 토스트 한 장 (IA 3.5절). notify()가 sonner의 toast.custom으로 그린다. */
export function ToastCard({ type, message, action, onClose, onActionError }: ToastCardProps) {
  const [running, setRunning] = useState(false);
  const showSpinner = useDelayedFlag(running);
  const { Icon, className: iconClass } = ICONS[type];
  const isError = type === 'error';

  const runAction = async () => {
    if (!action || running) return;
    setRunning(true);
    try {
      await action.onClick();
    } catch (error) {
      console.error(error);
      onActionError?.(error);
    }
    onClose();
  };

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className="flex w-full items-center gap-3 rounded-2xl bg-popover py-1 pr-1 pl-4 text-sm text-popover-foreground shadow-float dark:border"
    >
      <Icon aria-hidden="true" className={cn('size-5 shrink-0', iconClass)} />
      <p className="line-clamp-2 min-w-0 flex-1 py-2">{message}</p>
      {action && (
        <Button
          type="button"
          variant="ghost"
          disabled={running}
          aria-busy={running || undefined}
          onClick={runAction}
          className="shrink-0 px-3 font-semibold text-primary"
        >
          {showSpinner && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
          {action.label}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="알림 닫기"
        disabled={running}
        onClick={onClose}
        className="shrink-0 text-muted-foreground"
      >
        <XIcon />
      </Button>
    </div>
  );
}
