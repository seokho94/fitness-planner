import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '@/ui/components/ui/button';
import { BottomSheet, type BottomSheetProps } from './BottomSheet';

/** md 이상(Dialog) / 미만(Drawer)을 고른다 */
function stubViewport(desktop: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: desktop,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function Harness(props: Partial<BottomSheetProps> & { onOpenChangeSpy?: (open: boolean) => void }) {
  const { onOpenChangeSpy, ...rest } = props;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>옵션 열기</Button>
      <BottomSheet
        title="정렬 방식"
        description="목록을 정렬할 기준을 고르세요"
        footer={<Button>적용</Button>}
        {...rest}
        open={open}
        onOpenChange={(next) => {
          onOpenChangeSpy?.(next);
          setOpen(next);
        }}
      >
        <Button>이름순</Button>
      </BottomSheet>
    </>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ['md 이상(Dialog)', true],
  ['md 미만(Drawer)', false],
])('BottomSheet %s', (_name, desktop) => {
  it('열리면 포커스가 시트 안으로 이동하고 ESC로 닫힌다', async () => {
    stubViewport(desktop);
    const onOpenChange = vi.fn();
    render(<Harness onOpenChangeSpy={onOpenChange} />);

    fireEvent.click(screen.getByRole('button', { name: '옵션 열기' }));
    const sheet = await screen.findByRole('dialog', { name: '정렬 방식' });
    expect(sheet).toHaveAccessibleDescription('목록을 정렬할 기준을 고르세요');
    await waitFor(() => expect(sheet).toContainElement(document.activeElement as HTMLElement));

    fireEvent.keyDown(document.activeElement ?? sheet, { key: 'Escape' });

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('busy면 ESC로 닫히지 않고 footer 버튼이 비활성', async () => {
    stubViewport(desktop);
    const onOpenChange = vi.fn();
    render(<Harness busy onOpenChangeSpy={onOpenChange} />);

    fireEvent.click(screen.getByRole('button', { name: '옵션 열기' }));
    const sheet = await screen.findByRole('dialog', { name: '정렬 방식' });
    expect(sheet).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: '적용' })).toBeDisabled();

    fireEvent.keyDown(document.activeElement ?? sheet, { key: 'Escape' });

    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByRole('dialog', { name: '정렬 방식' })).toBeInTheDocument();
  });

  it('error가 있으면 본문 위에 role=alert 문구를 보인다', async () => {
    stubViewport(desktop);
    render(<Harness error="가져오지 못했어요" />);

    fireEvent.click(screen.getByRole('button', { name: '옵션 열기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('가져오지 못했어요');
  });
});
