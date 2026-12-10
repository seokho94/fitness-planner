import { Activity, CalendarDays, House, ListChecks, Settings, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  /** 활성 탭은 URL 접두어로 정한다 (IA 1.1절) */
  prefixes: string[];
}

/** 하단 탭·사이드 내비 공통 5개 항목. 순서 고정 (IA 1.1절) */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: '홈', Icon: House, prefixes: ['/workout'] },
  { to: '/routines', label: '루틴', Icon: ListChecks, prefixes: ['/routines', '/exercises'] },
  { to: '/history', label: '히스토리', Icon: CalendarDays, prefixes: ['/history'] },
  { to: '/body', label: '체성분', Icon: Activity, prefixes: ['/body'] },
  { to: '/settings', label: '설정', Icon: Settings, prefixes: ['/settings'] },
];

function hasPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function activeNavItem(pathname: string): NavItem | undefined {
  if (pathname === '/') return NAV_ITEMS[0];
  return NAV_ITEMS.find((item) => item.prefixes.some((prefix) => hasPrefix(pathname, prefix)));
}
