import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// globals를 쓰지 않으므로 RTL 자동 정리가 동작하지 않는다. 직접 정리한다.
afterEach(() => {
  cleanup();
});
