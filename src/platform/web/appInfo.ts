import type { AppInfo, AppInfoPort } from '../types';

/** Vite define으로 주입한 빌드 상수(PI 4.8절). */
export const WEB_APP_INFO: AppInfo = {
  version: __APP_VERSION__,
  build: __APP_BUILD__,
  platform: 'web',
};

export function createWebAppInfo(): AppInfoPort {
  return {
    get: async () => ({ ...WEB_APP_INFO }),
  };
}
