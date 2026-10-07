import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      // 로컬 날짜 귀속(C-3) 테스트가 실행 환경에 따라 달라지지 않도록 시간대를 KST로 고정한다.
      env: { TZ: 'Asia/Seoul' },
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
    },
  }),
);
