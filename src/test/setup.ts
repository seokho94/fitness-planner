import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom에는 ResizeObserver가 없다. Radix(RadioGroup의 폼 숨김 입력 등)가 크기를 잴 때 쓴다.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// 전체 시험을 병렬로 돌리면 화면을 처음 그리는 데 몇 초가 걸릴 때가 있다. findBy·waitFor 기본값(1초)을 늘린다.
// 더 길게 기다려야 하는 파일은 파일 안에서 다시 늘린다.
configure({ asyncUtilTimeout: 10_000 });

// globals를 쓰지 않으므로 RTL 자동 정리가 동작하지 않는다. 직접 정리한다.
afterEach(() => {
  cleanup();
});
