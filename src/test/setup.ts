import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom에는 ResizeObserver가 없다. Radix(RadioGroup의 폼 숨김 입력 등)가 크기를 잴 때 쓴다.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// globals를 쓰지 않으므로 RTL 자동 정리가 동작하지 않는다. 직접 정리한다.
afterEach(() => {
  cleanup();
});
