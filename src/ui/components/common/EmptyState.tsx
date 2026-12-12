import { InboxIcon, SearchXIcon, TriangleAlertIcon, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';

export type EmptyStateVariant = 'empty' | 'no-results' | 'error';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** 비활성 이유. 버튼 아래에 표시한다 */
  disabledReason?: string;
}

export interface EmptyStateProps {
  /** 데이터 없음 / 검색·필터 결과 없음 / 불러오기 실패 */
  variant?: EmptyStateVariant;
  icon?: LucideIcon;
  /** 한 줄 상태 설명. error는 기본 "불러오지 못했어요" */
  title?: string;
  description?: string;
  action?: EmptyStateAction;
  className?: string;
}

const DEFAULT_ICONS: Record<EmptyStateVariant, LucideIcon> = {
  empty: InboxIcon,
  'no-results': SearchXIcon,
  error: TriangleAlertIcon,
};

export const EMPTY_STATE_ERROR_TITLE = '불러오지 못했어요';

/** 빈 상태 (IA 3.4절). 목록·그래프 자리에 데이터가 없거나 불러오기에 실패했을 때 그 자리를 채운다. */
export function EmptyState({
  variant = 'empty',
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const reasonId = useId();
  const Icon = icon ?? DEFAULT_ICONS[variant];
  const isError = variant === 'error';
  const showReason = action?.disabled && action.disabledReason;

  return (
    <div
      role={isError ? 'alert' : undefined}
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-4 py-10 text-center',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'flex size-16 items-center justify-center rounded-full',
          isError
            ? 'bg-destructive-soft text-destructive-soft-foreground'
            : 'bg-surface-2 text-muted-foreground',
        )}
      >
        <Icon strokeWidth={1.75} className="size-8" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold">
          {title ?? (isError ? EMPTY_STATE_ERROR_TITLE : '')}
        </p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && (
        <div className="flex flex-col items-center gap-2">
          <Button
            type="button"
            variant={isError ? 'secondary' : 'default'}
            disabled={action.disabled}
            aria-describedby={showReason ? reasonId : undefined}
            onClick={action.onClick}
          >
            {action.label}
          </Button>
          {showReason && (
            <p id={reasonId} className="text-sm text-muted-foreground">
              {action.disabledReason}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
