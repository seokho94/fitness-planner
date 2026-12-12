// 차트 공통 틀 (T7 7.2절): 크기, role="img" + aria-label 요약, tabular-nums, 빈 상태, 툴팁 상자
import { cloneElement, type ReactElement, type ReactNode } from 'react';
import { ResponsiveContainer } from 'recharts';
import { cn } from '@/ui/lib/utils';

export type ChartSize = { width: number; height: number };

type ChartFrameProps = {
  ariaLabel: string;
  /** 축 위 단위 (`kg`) */
  unit?: string;
  /** 고정 높이(px). 없으면 md 미만 200px / 이상 240px */
  height?: number;
  /** 고정 크기. 테스트(jsdom에는 레이아웃이 없다)나 크기가 정해진 자리에서 쓴다 */
  size?: ChartSize;
  /** 차트 아래 안내 문구 (점 1개 등) */
  note?: ReactNode;
  className?: string;
  children: ReactElement<Partial<ChartSize>>;
};

export function ChartFrame({
  ariaLabel,
  unit,
  height,
  size,
  note,
  className,
  children,
}: ChartFrameProps) {
  return (
    <div data-slot="chart" className={cn('w-full text-xs tabular-nums', className)}>
      <div role="img" aria-label={ariaLabel}>
        {unit && (
          <div aria-hidden="true" className="mb-1 text-xs text-muted-foreground">
            {unit}
          </div>
        )}
        <div
          className={cn(height === undefined && !size && 'h-[200px] md:h-[240px]')}
          style={size ? { height: size.height } : height !== undefined ? { height } : undefined}
        >
          {size ? (
            cloneElement(children, size)
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {children}
            </ResponsiveContainer>
          )}
        </div>
      </div>
      {note && <p className="mt-2 text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

/** 툴팁 상자 (T7 7.4절). 첫 줄은 제목, 나머지는 값 */
export function ChartTooltipBox({ title, lines }: { title: string; lines: readonly string[] }) {
  return (
    <div className="rounded-xl bg-popover px-3 py-2 text-xs text-popover-foreground tabular-nums shadow-float dark:border">
      <p className="font-medium">{title}</p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

type ChartEmptyStateProps = {
  title?: string;
  description?: string;
  action?: ReactNode;
};

/** 카드 안 작은 빈 상태 (T7 3.2절: 아이콘 생략, 제목 + 설명 + 선택 버튼). 빈 축만 있는 차트 대신 그린다 */
export function ChartEmptyState({
  title = '이 기간에는 기록이 없어요',
  description,
  action,
}: ChartEmptyStateProps) {
  return (
    <div
      data-slot="chart-empty"
      className="flex min-h-[200px] flex-col items-center justify-center gap-1 px-4 py-6 text-center md:min-h-[240px]"
    >
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
