import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCI = Boolean(process.env.CI);

// E2E는 빌드 결과(dist)를 vite preview로 띄워 실제 배포본과 같은 코드로 확인한다.
export default defineConfig({
  testDir: './e2e',
  // 핵심 시나리오는 루틴 만들기부터 세션 종료까지 한 테스트에서 진행해 로컬에서도 20초 가까이 걸린다.
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // 로컬 날짜 귀속(C-3)이 실행 환경에 따라 달라지지 않도록 단위 테스트와 같은 KST로 고정한다.
    timezoneId: 'Asia/Seoul',
    locale: 'ko-KR',
    // 실패한 테스트만 trace를 남긴다. CI는 test-results/를 아티팩트로 올린다.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop-chrome',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // 설계 최소 폭 360px (IA 1.3절)
      name: 'mobile-360',
      use: { ...devices['Pixel 5'], viewport: { width: 360, height: 780 } },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
});
