import { useEffect, useEffectEvent } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { usePlatform } from '@/platform';
import { cn } from '@/ui/lib/utils';
import { DESKTOP_QUERY, useMediaQuery } from '@/ui/hooks/useMediaQuery';
import { overlayStack } from '../navigation/overlayStack';
import { useCurrentScreen } from '../navigation/screenHandle';
import { useNavigateBack } from '../navigation/useBackNavigation';
import { ActiveSessionBar } from '../session/ActiveSessionBar';
import { SessionConflictHost } from '../session/SessionConflictHost';
import { BottomTabBar, SideNav } from './NavLinks';
import { ToasterSlot } from './slots';

/** 모든 화면을 감싸는 틀: 하단 탭/사이드 내비, 진행 중 세션 바, 토스트 자리 (IA 1장) */
export function AppLayout() {
  const platform = usePlatform();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const screen = useCurrentScreen();
  const navigateBack = useNavigateBack();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const hideAllNav = screen?.handle.hideAllNav ?? false;
  const showSideNav = isDesktop && !hideAllNav;
  const showTabBar = !isDesktop && !hideAllNav && (screen?.handle.tabBar ?? true);

  // ESC는 가장 위 오버레이부터 닫는다. 화면 이동은 하지 않는다 (IA 2.4절).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && overlayStack.closeTop()) event.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Android 뒤로: 오버레이 → 화면별 뒤로 → 탭 루트는 홈 → 홈은 앱 종료 (IA 2.4절, PI 4.1절)
  // 화면이 바뀐 직후(다시 등록하는 효과가 돌기 전)에 눌러도 현재 경로로 처리하도록 Effect Event로 읽는다.
  const onBack = useEffectEvent((): 'handled' => {
    if (overlayStack.closeTop()) return 'handled';
    if (pathname === '/') {
      void platform.backButton.exitApp();
    } else if (screen?.handle.parent) {
      navigateBack(screen);
    } else {
      void navigate('/');
    }
    return 'handled';
  });
  useEffect(() => platform.backButton.onBack(() => onBack()), [platform]);

  return (
    <div className="min-h-svh bg-background text-foreground">
      {showSideNav && <SideNav />}
      <div
        className={cn(
          'pr-(--fp-safe-right) pl-(--fp-safe-left)',
          showSideNav && 'pl-[calc(15rem+var(--fp-safe-left))]',
          showTabBar && 'pb-[calc(3.5rem+var(--fp-safe-bottom))]',
        )}
      >
        <div className="mx-auto w-full md:max-w-[640px] lg:max-w-[720px]">
          <Outlet />
        </div>
      </div>
      <ActiveSessionBar visible={showTabBar && screen?.handle.screen !== 'S-01'} />
      {showTabBar && <BottomTabBar />}
      <ToasterSlot aboveTabBar={showTabBar} />
      <SessionConflictHost />
    </div>
  );
}
