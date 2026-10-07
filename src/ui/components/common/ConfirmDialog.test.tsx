import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '@/ui/components/ui/button';
import { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog';

function Harness({
  onOpenChangeSpy,
  ...props
}: Partial<ConfirmDialogProps> & { onOpenChangeSpy?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>세션 삭제</Button>
      <ConfirmDialog
        title="세션을 삭제할까요?"
        description="이 세션의 세트 12개가 기록에서 사라져요"
        confirmLabel="삭제"
        tone="destructive"
        onConfirm={vi.fn()}
        {...props}
        open={open}
        onOpenChange={(next) => {
          onOpenChangeSpy?.(next);
          setOpen(next);
        }}
      />
    </>
  );
}

async function openDialog() {
  fireEvent.click(screen.getByRole('button', { name: '세션 삭제' }));
  return screen.findByRole('alertdialog', { name: '세션을 삭제할까요?' });
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ConfirmDialog', () => {
  it('열리면 포커스가 안으로 이동하고(destructive는 취소 버튼) ESC로 닫힌다', async () => {
    const onOpenChange = vi.fn();
    render(<Harness onOpenChangeSpy={onOpenChange} />);

    const dialog = await openDialog();
    expect(dialog).toHaveAccessibleDescription('이 세션의 세트 12개가 기록에서 사라져요');
    await waitFor(() => expect(screen.getByRole('button', { name: '취소' })).toHaveFocus());
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    fireEvent.keyDown(document.activeElement ?? dialog, { key: 'Escape' });

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('tone=default면 확인 버튼에 포커스한다', async () => {
    render(<Harness tone="default" confirmLabel="이어하기" cancelLabel="닫기" />);

    await openDialog();

    await waitFor(() => expect(screen.getByRole('button', { name: '이어하기' })).toHaveFocus());
  });

  it('확인하면 onConfirm을 실행하고 성공하면 닫는다', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<Harness onConfirm={onConfirm} />);

    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('실행 중에는 두 버튼이 비활성이고 ESC로 닫히지 않는다', async () => {
    let finish: () => void = () => undefined;
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const onOpenChange = vi.fn();
    render(<Harness onConfirm={onConfirm} onOpenChangeSpy={onOpenChange} />);

    const dialog = await openDialog();
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));

    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '취소' })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('onConfirm이 실패하면 다이얼로그를 유지하고 오류 문구와 "다시 시도"를 보인다', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('IDB 실패'));
    render(<Harness onConfirm={onConfirm} />);

    await openDialog();
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('작업을 완료하지 못했어요');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled();
    expect(screen.queryByText('IDB 실패')).not.toBeInTheDocument();
  });
});
