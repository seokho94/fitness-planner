import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useHasInProgressSession } from '@/state/useInProgressSession';
import { cn } from '@/ui/lib/utils';
import { activeNavItem, NAV_ITEMS, type NavItem } from './navItems';

/** 탭을 누르면 탭 루트로, 이미 루트면 맨 위로 스크롤한다 (IA 1.1절) */
function useNavItemClick() {
  const { pathname } = useLocation();
  return (item: NavItem) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (pathname === item.to) {
      event.preventDefault();
      window.scrollTo({ top: 0 });
    }
  };
}

/** 진행 중 세션이 있으면 홈 탭 아이콘에 점 배지 (IA 1.1절). 바·배너가 같은 정보를 주므로 장식으로 둔다 */
function NavIcon({
  item,
  className,
  active = false,
}: {
  item: NavItem;
  className: string;
  active?: boolean;
}) {
  const hasSession = useHasInProgressSession();
  const badge = hasSession && item.to === '/';
  return (
    <span className="relative inline-flex">
      <item.Icon aria-hidden="true" strokeWidth={active ? 2.25 : 1.75} className={className} />
      {badge && (
        <span
          data-testid="session-badge"
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-destructive"
        />
      )}
    </span>
  );
}

/** 모바일·태블릿 하단 탭 바. 높이 56px + 안전 영역 (IA 1.3절) */
export function BottomTabBar() {
  const { pathname } = useLocation();
  const active = activeNavItem(pathname);
  const onItemClick = useNavItemClick();

  return (
    <nav
      aria-label="하단 탭"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pr-(--fp-safe-right) pb-(--fp-safe-bottom) pl-(--fp-safe-left)"
    >
      <ul className="flex h-14">
        {NAV_ITEMS.map((item) => {
          const isActive = item === active;
          return (
            <li key={item.to} className="flex-1">
              <Link
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                onClick={onItemClick(item)}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-0.5 text-xs',
                  isActive ? 'font-medium text-primary' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'inline-flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-(--duration-fast)',
                    isActive && 'bg-accent',
                  )}
                >
                  <NavIcon item={item} active={isActive} className="size-6" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** PC(lg 이상) 왼쪽 사이드 내비게이션. 폭 240px, 같은 5개 항목 (IA 1.3절) */
export function SideNav() {
  const { pathname } = useLocation();
  const active = activeNavItem(pathname);
  const onItemClick = useNavItemClick();

  return (
    <nav
      aria-label="사이드 내비게이션"
      className="fixed inset-y-0 left-0 z-30 w-60 border-r bg-sidebar pt-[calc(var(--fp-safe-top)+1rem)] pb-(--fp-safe-bottom) pl-(--fp-safe-left) text-sidebar-foreground"
    >
      <div className="flex items-center gap-3 px-6 pb-4">
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
        >
          헬
        </span>
        <p className="text-lg font-bold">헬스 플래너</p>
      </div>
      <ul className="flex flex-col gap-1 px-3">
        {NAV_ITEMS.map((item) => {
          const isActive = item === active;
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                onClick={onItemClick(item)}
                className={cn(
                  'flex touch-target items-center gap-3 rounded-full px-4 text-sm',
                  isActive
                    ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                    : 'hover:bg-sidebar-accent/60',
                )}
              >
                <NavIcon item={item} active={isActive} className="size-5" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
