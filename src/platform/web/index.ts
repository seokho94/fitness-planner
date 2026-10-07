import type { Platform } from '../types';
import { createWebAppInfo } from './appInfo';
import { createWebAppState } from './appState';
import { createWebBackButton } from './backButton';
import { createWebFiles } from './files';
import { createWebHaptics } from './haptics';
import { createWebNotifications } from './notifications';
import { createWebSound } from './sound';
import { createWebStorage } from './storage';
import { createWebSystemUi } from './systemUiPort';
import { createWebWakeLock } from './wakeLock';

/** 1단계(웹 MVP) 구현. 포트별 동작은 PI 4.10절 1단계 열을 따른다. */
export function createWebPlatform(): Platform {
  const sound = createWebSound();
  let initialized = false;

  return {
    kind: 'web',

    async init() {
      if (initialized) return;
      initialized = true;
      try {
        sound.unlockOnFirstGesture();
      } catch (error) {
        console.error('[platform] 초기화 실패', error);
      }
    },

    backButton: createWebBackButton(),
    appState: createWebAppState(),
    notifications: createWebNotifications(),
    haptics: createWebHaptics(),
    sound,
    wakeLock: createWebWakeLock(),
    files: createWebFiles(),
    storage: createWebStorage(),
    appInfo: createWebAppInfo(),
    systemUi: createWebSystemUi(),
  };
}
