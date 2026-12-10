import type { ReactNode } from 'react';
import { cn } from '@/ui/lib/utils';
import { usePrefersReducedMotion } from '@/ui/theme/usePrefersReducedMotion';

export interface ProgressRingProps {
  /** 0~1. 범위 밖 값은 잘라 쓴다 */
  ratio: number;
  /** 지름(px) */
  size?: number;
  strokeWidth?: number;
  /** 링 안 가운데 내용 */
  children?: ReactNode;
  className?: string;
  /** 진행 선 색. 기본은 primary */
  indicatorClassName?: string;
}

/**
 * 진행 링 (ui-redesign 4장). 장식이라 화면 읽기 프로그램에는 숨기고, 값은 안쪽 글자로 전한다.
 * 움직임 줄이기에서는 선이 바로 바뀐다.
 */
export function ProgressRing({
  ratio,
  size = 160,
  strokeWidth = 10,
  children,
  className,
  indicatorClassName = 'stroke-primary',
}: ProgressRingProps) {
  const reducedMotion = usePrefersReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const length = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0));

  return (
    <div
      className={cn('relative flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-muted"
        />
        <circle
          data-progress-ring-indicator
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - clamped)}
          className={cn(
            indicatorClassName,
            !reducedMotion && 'transition-[stroke-dashoffset] duration-300 ease-linear',
          )}
        />
      </svg>
      {children}
    </div>
  );
}
