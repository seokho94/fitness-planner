import { cn } from '@/ui/lib/utils';

/**
 * 진행 중 세션 바 자리 (IA 1.4절). 탭 바 바로 위에 붙는다.
 * 진행 중 세션 조회는 운동 세션 작업(S9)에서 연결한다. 지금은 세션이 없다고 보고 아무것도 그리지 않는다.
 */
export function ActiveSessionBar({ visible }: { visible: boolean }) {
  if (!visible) return null;
  // S9: 진행 중 세션이 있으면 루틴 이름·경과 시간·휴식 남은 시간을 그리고, 누르면 /workout으로 간다.
  return null;
}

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
