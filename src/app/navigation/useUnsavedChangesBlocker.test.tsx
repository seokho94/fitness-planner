import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Link, Outlet, type RouteObject } from 'react-router-dom';
import { routes } from '../routes';
import { renderAt } from '../testUtils';
import { DiscardChangesDialog } from './DiscardChangesDialog';
import { useUnsavedChangesBlocker } from './useUnsavedChangesBlocker';

function DirtyForm() {
  const blocker = useUnsavedChangesBlocker(true);
  return (
    <>
      <Link to="/">나가기</Link>
      <Link to="exercises">운동 추가</Link>
      <Outlet />
      <DiscardChangesDialog blocker={blocker} />
    </>
  );
}

function renderForm() {
  const [root] = routes;
  // index 라우트는 children을 가질 수 없어 타입을 좁힌다.
  if (root.index) throw new Error('루트 라우트가 index 라우트다.');
  const withForm: RouteObject[] = [
    {
      ...root,
      children: [
        ...(root.children ?? []),
        {
          path: 'form',
          element: <DirtyForm />,
          children: [{ path: 'exercises', element: <p>선택 화면</p> }],
        },
      ],
    },
  ];
  return renderAt(['/form'], { routes: withForm });
}

const dialog = () => screen.queryByRole('alertdialog', { name: '변경 사항을 버릴까요?' });

describe('useUnsavedChangesBlocker (IA 2.4절)', () => {
  it('저장하지 않은 변경이 있으면 이동을 막고 확인 다이얼로그를 띄운다', async () => {
    const { router } = renderForm();
    fireEvent.click(screen.getByRole('link', { name: '나가기' }));

    await waitFor(() => expect(dialog()).toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/form');

    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/form');
  });

  it('버리기를 누르면 막았던 이동을 이어 간다', async () => {
    const { router } = renderForm();
    fireEvent.click(screen.getByRole('link', { name: '나가기' }));
    fireEvent.click(await screen.findByRole('button', { name: '버리기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('ESC는 다이얼로그만 닫는다', async () => {
    const { router } = renderForm();
    fireEvent.click(screen.getByRole('link', { name: '나가기' }));
    await waitFor(() => expect(dialog()).toBeInTheDocument());

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/form');
  });

  it('폼 아래 자식 라우트(선택 모드 S-02)로는 막지 않는다', async () => {
    const { router } = renderForm();
    fireEvent.click(screen.getByRole('link', { name: '운동 추가' }));

    expect(await screen.findByText('선택 화면')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/form/exercises');
    expect(dialog()).not.toBeInTheDocument();
  });
});
