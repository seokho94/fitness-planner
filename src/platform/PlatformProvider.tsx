import type { ReactNode } from 'react';
import { PlatformContext } from './platformContext';
import type { Platform } from './types';

interface PlatformProviderProps {
  /** 앱은 createPlatform() 결과, 테스트는 createFakePlatform() 결과를 넘긴다(FK-7). */
  value: Platform;
  children?: ReactNode;
}

export function PlatformProvider({ value, children }: PlatformProviderProps) {
  return <PlatformContext value={value}>{children}</PlatformContext>;
}
