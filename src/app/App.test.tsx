import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlatformProvider } from '@/platform';
import { createFakePlatform } from '@/platform/fake';
import { App } from './App';

describe('App', () => {
  it('브라우저 라우터로 시작 화면(S-01 홈)을 그린다', () => {
    render(
      <PlatformProvider value={createFakePlatform()}>
        <App />
      </PlatformProvider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: '홈' })).toBeInTheDocument();
  });
});
