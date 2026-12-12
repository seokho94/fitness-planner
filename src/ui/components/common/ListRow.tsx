import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/ui/lib/utils';

export interface ListRowProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** 왼쪽 36~48px 시각 요소(썸네일, 부위 색 점, 날짜) */
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  /** 오른쪽 숫자·값·태그 */
  trailing?: ReactNode;
}

/**
 * 리스트 행 (ui-redesign 4장). 최소 높이 56px, 행 사이는 1px 구분선.
 * 눌러서 동작하는 행은 바깥에서 Link·button으로 감싼다.
 */
export function ListRow({ leading, title, subtitle, trailing, className, ...props }: ListRowProps) {
  return (
    <div
      className={cn('flex min-h-14 items-center gap-3 py-2 not-first:border-t', className)}
      {...props}
    >
      {leading && <div className="flex shrink-0 items-center justify-center">{leading}</div>}
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-medium">{title}</div>
        {subtitle && <div className="truncate text-sm text-muted-foreground">{subtitle}</div>}
      </div>
      {trailing && <div className="shrink-0 text-right tabular-nums">{trailing}</div>}
    </div>
  );
}
