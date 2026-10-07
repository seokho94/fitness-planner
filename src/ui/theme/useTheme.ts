import { useSyncExternalStore } from 'react';
import { getThemeController, type ThemePreference, type ThemeState } from './themeController';

/** 화면 코드가 테마 선택값·적용 테마를 읽는 훅 (T9 5.5.3절). 선택 UI는 S-16에서 만든다. */
export function useTheme(): ThemeState & {
  setPreference: (preference: ThemePreference) => boolean;
} {
  const controller = getThemeController();
  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  return { ...state, setPreference: controller.setPreference };
}
