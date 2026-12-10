import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/ui/lib/utils';

// 면 색으로 구분한다. 테두리·그림자는 쓰지 않는다(ui-redesign 2.6절).
const cardVariants = cva('rounded-2xl p-4', {
  variants: {
    variant: {
      default: 'bg-card text-card-foreground',
      accent: 'bg-accent text-accent-foreground',
      primary: 'bg-primary text-primary-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

export type CardProps = ComponentProps<'div'> & VariantProps<typeof cardVariants>;

/** 카드 면 (ui-redesign 4장). `rounded-lg border p-4` 반복을 대체한다. */
export function Card({ className, variant, ...props }: CardProps) {
  return <div className={cn(cardVariants({ variant }), className)} {...props} />;
}
