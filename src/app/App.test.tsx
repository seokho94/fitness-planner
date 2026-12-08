import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import { PlatformProvider } from '@/platform';
import { createFakePlatform } from '@/platform/fake';
import { createTestDbEnv } from '@/test/db';
import { App } from './App';
import { createAppRuntime } from './runtime';

describe('App', () => {
  const env = createTestDbEnv();

  afterEach(() => {
    env.close();
  });

  it('부트가 끝나면 브라우저 라우터로 시작 화면(S-01 홈)을 그린다', async () => {
    const platform = createFakePlatform();
    const runtime = createAppRuntime(platform, { db: env.open(), prefs: createMemoryPrefs() });
    render(
      <PlatformProvider value={platform}>
        <App runtime={runtime} />
      </PlatformProvider>,
    );

    expect(await screen.findByRole('heading', { level: 1, name: '홈' })).toBeInTheDocument();
  });
});
