import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { AppErrorBoundary } from './ErrorBoundary';
import { routes } from './routes';
import { renderAt } from './testUtils';

function Boom(): never {
  throw new Error('렌더 오류');
}

beforeEach(() => {
  // React·라우터가 잡은 오류를 콘솔에 남기는 것을 숨긴다.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('최상위 ErrorBoundary (LC 2.3절 7단계)', () => {
  it('화면 렌더 오류가 나면 "문제가 생겼어요" 화면이 보인다', async () => {
    const [root] = routes;
    // index 라우트는 children을 가질 수 없어 타입을 좁힌다.
    if (root.index) throw new Error('루트 라우트가 index 라우트다.');
    const withBoom: RouteObject[] = [
      { ...root, children: [...(root.children ?? []), { path: 'boom', element: <Boom /> }] },
    ];
    renderAt(['/boom'], { routes: withBoom });

    expect(await screen.findByRole('heading', { name: '문제가 생겼어요' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeInTheDocument();
  });

  it('라우터 밖 렌더 오류도 잡고, 다시 불러오기를 누르면 페이지를 다시 불러온다', () => {
    const onReload = vi.fn();
    render(
      <AppErrorBoundary onReload={onReload}>
        <Boom />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole('heading', { name: '문제가 생겼어요' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('오류가 없으면 자식을 그대로 그린다', () => {
    render(
      <AppErrorBoundary>
        <p>정상</p>
      </AppErrorBoundary>,
    );
    expect(screen.getByText('정상')).toBeInTheDocument();
  });
});
