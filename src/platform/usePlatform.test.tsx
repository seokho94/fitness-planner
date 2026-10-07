import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createFakePlatform } from './fake';
import { createPlatform, PlatformProvider, usePlatform } from './index';
import type { Platform } from './types';

function KindLabel({ onPlatform }: { onPlatform?: (p: Platform) => void }) {
  const platform = usePlatform();
  onPlatform?.(platform);
  return <p>{platform.kind}</p>;
}

describe('usePlatform', () => {
  it('createPlatform()은 1단계라 웹 구현을 돌려주고 usePlatform()으로 받을 수 있다', async () => {
    const platform = await createPlatform();
    let received: Platform | undefined;

    render(
      <PlatformProvider value={platform}>
        <KindLabel onPlatform={(p) => (received = p)} />
      </PlatformProvider>,
    );

    expect(screen.getByText('web')).toBeInTheDocument();
    expect(received).toBe(platform);
    await expect(received?.notifications.permissionState()).resolves.toBe('unsupported');
  });

  it('테스트에서는 가짜 구현을 주입할 수 있다', async () => {
    const fake = createFakePlatform({ kind: 'android' });
    let received: Platform | undefined;

    render(
      <PlatformProvider value={fake}>
        <KindLabel onPlatform={(p) => (received = p)} />
      </PlatformProvider>,
    );

    expect(screen.getByText('android')).toBeInTheDocument();
    await received?.haptics.vibrate(200);
    expect(fake.haptics.vibrations).toEqual([200]);
  });
});
