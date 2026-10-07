import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppToaster } from './AppToaster';
import { notify } from './notify';
import { ToastCard } from './ToastCard';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => {
    notify.dismiss();
  });
  vi.restoreAllMocks();
});

describe('ToastCard', () => {
  it('실행 취소를 누르면 콜백을 부르고 토스트를 닫는다', async () => {
    const onUndo = vi.fn();
    const onClose = vi.fn();
    render(
      <ToastCard
        type="success"
        message="세션을 삭제했어요"
        action={{ label: '실행 취소', onClick: onUndo }}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('세션을 삭제했어요');
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));

    expect(onUndo).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('액션 실행 중에는 버튼이 비활성이고, 실패하면 onActionError로 알린다', async () => {
    let fail: (error: Error) => void = () => undefined;
    const onClick = vi.fn(() => new Promise<void>((_resolve, reject) => (fail = reject)));
    const onActionError = vi.fn();
    const onClose = vi.fn();
    render(
      <ToastCard
        type="error"
        message="저장하지 못했어요"
        action={{ label: '다시 시도', onClick }}
        onClose={onClose}
        onActionError={onActionError}
      />,
    );

    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    const retry = screen.getByRole('button', { name: '다시 시도' });
    fireEvent.click(retry);
    expect(retry).toBeDisabled();

    await act(async () => fail(new Error('again')));

    expect(onActionError).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('notify (sonner)', () => {
  it('notify.undoable의 실행 취소를 누르면 콜백이 호출된다', async () => {
    const onUndo = vi.fn();
    render(<AppToaster />);

    act(() => {
      notify.undoable('루틴을 삭제했어요', onUndo);
    });

    fireEvent.click(await screen.findByRole('button', { name: '실행 취소' }));

    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('notify.error는 role=alert로 보인다', async () => {
    render(<AppToaster />);

    act(() => {
      notify.error('저장하지 못했어요');
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했어요');
  });
});
