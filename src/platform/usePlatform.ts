import { use } from 'react';
import { PlatformContext } from './platformContext';
import type { Platform } from './types';

/** PlatformProvider가 내려 준 Platform. 화면은 브라우저 플랫폼 API 대신 이것만 쓴다(PI P-1). */
export function usePlatform(): Platform {
  const platform = use(PlatformContext);
  if (!platform) {
    throw new Error('usePlatform()은 <PlatformProvider> 안에서만 쓸 수 있습니다.');
  }
  return platform;
}
