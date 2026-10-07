import type { ComponentProps } from 'react';
import { cn } from '@/ui/lib/utils';

// shadcn/ui Skeleton. 스크린리더가 읽지 않게 aria-hidden (IA 5.8절).
function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-muted', className)}
      {...props}
    />
  );
}

export { Skeleton };
