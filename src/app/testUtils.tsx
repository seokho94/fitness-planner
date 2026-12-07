import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { PlatformProvider } from '@/platform';
import { createFakePlatform } from '@/platform/fake';
import { routes } from './routes';

/** 앱 라우트를 메모리 라우터로 그린다. 마지막 항목에서 시작하므로 앞 항목은 앱 안 이동 기록이 된다 */
export function renderAt(entries: string[], options: { routes?: RouteObject[] } = {}) {
  const platform = createFakePlatform();
  const router = createMemoryRouter(options.routes ?? routes, {
    initialEntries: entries,
    initialIndex: entries.length - 1,
  });
  const result = render(
    <PlatformProvider value={platform}>
      <RouterProvider router={router} />
    </PlatformProvider>,
  );
  return { ...result, router, platform };
}

/** matchMedia가 없는 jsdom에서 화면 폭을 흉내 낸다. min-width 쿼리만 계산한다 */
export function setViewportWidth(width: number) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => {
      const min = /min-width:\s*(\d+)px/.exec(query);
      return {
        matches: min ? width >= Number(min[1]) : false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      };
    },
  });
}

export function resetViewport() {
  Reflect.deleteProperty(window, 'matchMedia');
}
