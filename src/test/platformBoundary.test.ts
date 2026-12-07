import { describe, expect, it } from 'vitest';

// src 전체 소스를 문자열로 읽는다(Vite import.meta.glob).
const sources = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** navigator.vibrate / navigator?.storage / navigator.wakeLock 등 직접 호출 */
const DIRECT_PLATFORM_API = /\bnavigator\s*\??\.\s*(vibrate|storage|wakeLock)\b/;

describe('플랫폼 API 격리 (PI P-1)', () => {
  it('src/platform 밖에서 navigator.vibrate·storage·wakeLock을 직접 부르지 않는다', () => {
    const files = Object.keys(sources);
    expect(files.length).toBeGreaterThan(0);

    const violations = files
      .filter((file) => !file.startsWith('/src/platform/'))
      // 이 파일은 정규식 검증용 예시 문자열을 담고 있다.
      .filter((file) => file !== '/src/test/platformBoundary.test.ts')
      .filter((file) => DIRECT_PLATFORM_API.test(sources[file]));

    expect(violations).toEqual([]);
  });

  it('검사 정규식이 위반을 찾아낸다', () => {
    expect(DIRECT_PLATFORM_API.test('navigator.vibrate(200)')).toBe(true);
    expect(DIRECT_PLATFORM_API.test('await navigator?.storage.persist()')).toBe(true);
    expect(DIRECT_PLATFORM_API.test('platform.storage.persist()')).toBe(false);
  });
});
