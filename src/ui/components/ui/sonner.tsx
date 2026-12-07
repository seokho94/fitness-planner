import type { ComponentProps } from 'react';
import { Toaster as Sonner } from 'sonner';

// shadcn/ui Sonner. 카드 모양은 common/toast의 ToastCard가 그리므로 기본 스타일을 끈다(unstyled).
function Toaster(props: ComponentProps<typeof Sonner>) {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{ unstyled: true, classNames: { toast: 'w-full' } }}
      {...props}
    />
  );
}

export { Toaster };
