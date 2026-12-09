import { cn } from '@/ui/lib/utils';

/**
 * 토스트 영역 자리 (IA 1.4절, 3.5절). Sonner Toaster를 넣을 때 이 위치 규칙을 옮긴다.
 * 모바일: 탭 바(또는 하단 액션 영역) 위 8px, PC: 오른쪽 아래.
 */
export function ToasterSlot({ aboveTabBar }: { aboveTabBar: boolean }) {
  return (
    <div
      data-slot="toaster"
      className={cn(
        'pointer-events-none fixed inset-x-4 z-40 lg:inset-x-auto lg:right-6 lg:bottom-6',
        aboveTabBar
          ? 'bottom-[calc(3.5rem+var(--fp-safe-bottom)+0.5rem)]'
          : 'bottom-[calc(var(--fp-safe-bottom)+0.5rem)]',
      )}
    />
  );
}
