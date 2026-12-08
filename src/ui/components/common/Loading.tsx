import { LoaderCircleIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { useDelayedFlag } from './useDelayedFlag';

export interface LoadingRegionProps {
  /** 첫 결과 전(useLiveQuery가 undefined)인 동안 true */
  loading: boolean;
  /** 200ms가 지나도 결과가 없을 때 그릴 스켈레톤. 없으면 빈 영역만 유지한다 */
  skeleton?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/**
 * 데이터 영역 로딩 (IA 5.8절).
 * 0~200ms는 빈 영역, 그 뒤에는 스켈레톤, 스켈레톤은 한 번 보이면 300ms 이상 유지한다.
 * 로딩 중에는 children(EmptyState 포함)을 그리지 않고 영역에 aria-busy를 건다.
 */
export function LoadingRegion({ loading, skeleton, children, className }: LoadingRegionProps) {
  const showSkeleton = useDelayedFlag(loading);
  const busy = loading || showSkeleton;
  return (
    <div aria-busy={busy || undefined} className={className}>
      {busy ? showSkeleton && skeleton : children}
    </div>
  );
}

/**
 * DB에 쓰는 버튼 (IA 5.8절 "버튼 처리 중").
 * busy가 되면 바로 비활성으로 바꾸고, 200ms를 넘을 때만 라벨 앞에 스피너를 보인다.
 */
export function BusyButton({
  busy = false,
  disabled,
  children,
  className,
  ...props
}: ComponentProps<typeof Button> & { busy?: boolean }) {
  const showSpinner = useDelayedFlag(busy);
  return (
    <Button
      {...props}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn('relative', className)}
    >
      {showSpinner && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
      {children}
    </Button>
  );
}
