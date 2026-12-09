import { cva, type VariantProps } from 'class-variance-authority';
import { Slot as SlotPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/ui/lib/utils';

// shadcn/ui Button (new-york). 높이는 디자인 토큰 6.4절에 맞춰 바꿨다(기본 44px, lg 48px, sm은 36px + 히트 영역 44px).
// 채운 버튼(default, destructive)은 hover 때 면을 반투명(/90)으로 바꾸지 않는다. 라이트에서 흰 글자 대비가
// 4.5:1 밑으로 떨어지고(primary 4.49:1, destructive 약 4.2:1) 토큰 밖 색이 된다(시안 검수 E-01).
// 테두리 버튼·고스트처럼 토큰 색(accent)으로 바꾸는 hover는 그대로 둔다.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs focus-visible:ring-destructive/40',
        outline:
          'border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-4 py-2',
        sm: "hit-area h-9 px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
        lg: 'h-12 px-6 text-base',
        icon: 'size-11',
        'icon-lg': 'size-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? SlotPrimitive.Slot : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
