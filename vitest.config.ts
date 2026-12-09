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
      // 화면 시험은 fake-indexeddb와 화면 그리기를 여러 번 기다린다. 병렬 실행에서 기본 5초는 부족하다.
      testTimeout: 20_000,
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
      // 토큰·차트 테스트가 globals.css?raw로 값을 읽는다. include에 없는 CSS는 Vitest가 빈 문자열로 바꾼다.
      css: { include: [/globals\.css/] },
    },
  }),
);
