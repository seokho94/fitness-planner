import { useId } from 'react';
import { notify } from '@/ui/components/common';
import { ToggleGroup, ToggleGroupItem } from '@/ui/components/ui/toggle-group';
import { isThemePreference } from '@/ui/theme/themeController';
import { useTheme } from '@/ui/theme/useTheme';
import { SETTINGS_TEXTS as T, THEME_OPTIONS, themeHint } from './settingsTexts';

/**
 * 화면 테마 (T9 5.1절 #5, 5.5절, F-SE-01). 누르는 즉시 적용하고 `fp.theme`에 저장한다.
 * 저장 버튼·성공 토스트는 없다. 저장에 실패하면 이번 실행에만 적용하고 오류 토스트를 띄운다.
 */
export function ThemeSetting() {
  const { preference, applied, setPreference } = useTheme();
  const hintId = useId();

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{T.theme}</span>
      <ToggleGroup
        type="single"
        aria-label={T.theme}
        aria-describedby={hintId}
        value={preference}
        onValueChange={(next) => {
          if (!isThemePreference(next) || next === preference) return;
          if (!setPreference(next)) notify.error(T.themeSaveFailed);
        }}
        className="grid grid-cols-3 rounded-lg bg-muted p-1"
      >
        {THEME_OPTIONS.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="h-9 rounded-md text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p id={hintId} className="text-xs text-muted-foreground">
        {themeHint(preference, applied)}
      </p>
    </div>
  );
}
