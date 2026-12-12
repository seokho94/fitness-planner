import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createFakePlatform } from '@/platform/fake';
import { createForegroundLifecycle } from './foreground';
import { ForegroundContext } from './foregroundContext';
import { useForegroundTask } from './useForegroundTask';

function Probe({ label, onForeground }: { label: string; onForeground: (label: string) => void }) {
  useForegroundTask(() => onForeground(label));
  return null;
}

describe('useForegroundTask (LC 6.2절)', () => {
  it('마운트된 동안 복귀마다 최신 콜백을 부르고, 언마운트하면 부르지 않는다', async () => {
    const platform = createFakePlatform();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db: { open: async () => undefined, isOpen: () => true },
      onDbReopenFailed: vi.fn(),
    });
    lifecycle.start();
    const onForeground = vi.fn();

    const { rerender, unmount } = render(
      <ForegroundContext value={lifecycle}>
        <Probe label="처음" onForeground={onForeground} />
      </ForegroundContext>,
    );
    rerender(
      <ForegroundContext value={lifecycle}>
        <Probe label="바뀜" onForeground={onForeground} />
      </ForegroundContext>,
    );

    await lifecycle.handleForeground();
    expect(onForeground).toHaveBeenCalledExactlyOnceWith('바뀜');

    unmount();
    await lifecycle.handleForeground();
    expect(onForeground).toHaveBeenCalledOnce();
  });

  it('ForegroundContext가 없으면 아무것도 하지 않는다', () => {
    expect(() => render(<Probe label="x" onForeground={vi.fn()} />)).not.toThrow();
  });
});
