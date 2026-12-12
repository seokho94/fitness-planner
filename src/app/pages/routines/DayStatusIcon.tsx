import { CircleCheckIcon, CircleDotIcon, CircleIcon, CircleXIcon, MinusIcon } from 'lucide-react';
import type { DayStatus } from '@/domain/weekStatus';
import { cn } from '@/ui/lib/utils';

const ICONS = {
  completed: CircleCheckIcon,
  today: CircleDotIcon,
  missed: CircleXIcon,
  planned: CircleIcon,
  rest: MinusIcon,
} as const;

const TONES: Record<keyof typeof ICONS, string> = {
  completed: 'text-primary',
  today: 'text-primary',
  missed: 'text-destructive',
  planned: 'text-muted-foreground',
  rest: 'text-muted-foreground',
};

/**
 * 요일 상태 아이콘 (T5 7.2절). 색만으로 구분하지 않도록 상태마다 모양이 다르고, 문구는 곁에 따로 둔다(IA 5.6절).
 * `none`(지난 주 미완료)은 그리지 않는다.
 */
export function DayStatusIcon({ status, className }: { status: DayStatus; className?: string }) {
  if (status === 'none') return null;
  const Icon = ICONS[status];
  return <Icon aria-hidden="true" className={cn('size-4 shrink-0', TONES[status], className)} />;
}
