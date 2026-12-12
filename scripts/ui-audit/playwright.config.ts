import { fileURLToPath } from 'node:url';
import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import baseConfig from '../../playwright.config.ts';

type WebServer = Exclude<NonNullable<PlaywrightTestConfig['webServer']>, readonly unknown[]>;

// UI 진단용 스크린샷 캡처(FP-95). 기본 E2E(testDir ./e2e)와 Vitest(src/**)에는 들어가지 않는다.
// 실행: pnpm ui-audit → docs/5.improvements/ui-audit/{화면}_{폭}_{테마}.png
export default defineConfig({
  ...baseConfig,
  testDir: '.',
  testMatch: 'capture.spec.ts',
  // 데이터를 준비하고 11개 화면을 테마별로 찍어 한 테스트가 1분을 넘는다.
  timeout: 180_000,
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  // webServer 명령은 설정 파일 폴더에서 돈다. 저장소 루트에서 빌드하도록 cwd를 맞춘다.
  webServer: {
    ...(baseConfig.webServer as WebServer),
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
  },
  use: {
    ...baseConfig.use,
    trace: 'off',
    screenshot: 'off',
  },
  projects: [
    {
      name: 'mobile-360',
      use: { ...devices['Pixel 5'], viewport: { width: 360, height: 800 } },
    },
    {
      name: 'desktop-1024',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 768 } },
    },
  ],
});
