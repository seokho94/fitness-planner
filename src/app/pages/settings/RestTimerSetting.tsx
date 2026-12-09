import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, RANGES } from '@/domain/constants';
import { formatTimer } from '@/domain/format';
import type { SettingsRepository } from '@/data/repositories/settingsRepository';
import {
  DURATION_PRESETS,
  DurationInput,
  FilterChipGroup,
  notify,
  notifySaveFailure,
} from '@/ui/components/common';
import { REST_PRESETS, restSavedText, SETTINGS_TEXTS as T } from './settingsTexts';

/** 값을 바꾼 뒤 저장까지 기다리는 시간 (T9 5.2절) */
export const REST_SAVE_DEBOUNCE_MS = 1000;

const REST_RANGE = { ...DURATION_PRESETS.rest, ...RANGES.defaultRestSec };

/**
 * 휴식 타이머 기본값 (T9 5.1절 #2, 5.2절). 바꾸면 1초 뒤 자동 저장하고, 실패하면 저장된 값으로 되돌린다.
 * Settings를 읽지 못하면(부트 2단계 실패 포함) 메모리 기본값 90초를 보이고, 저장은 IA 5.5절 실패 처리를 따른다.
 */
export function RestTimerSetting({ settings }: { settings: SettingsRepository }) {
  const [value, setValue] = useState<number | null>(null);
  const saved = useRef<number>(DEFAULT_SETTINGS.defaultRestSec);
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; value: number } | null>(null);

  useEffect(() => {
    let active = true;
    settings
      .get()
      .catch((error: unknown) => {
        console.error('[settings] Settings 읽기 실패, 기본값으로 표시', error);
        return undefined;
      })
      .then((current) => {
        if (!active) return;
        const sec = current?.defaultRestSec ?? DEFAULT_SETTINGS.defaultRestSec;
        saved.current = sec;
        setValue((prev) => prev ?? sec);
      });
    return () => {
      active = false;
    };
  }, [settings]);

  const save = useCallback(
    (next: number) => {
      async function attempt(target: number): Promise<void> {
        try {
          const result = await settings.update({ defaultRestSec: target });
          saved.current = result.defaultRestSec;
          notify.success(restSavedText(formatTimer(result.defaultRestSec)));
        } catch (error) {
          // 그사이 다른 값을 고르지 않았으면 저장된 값으로 되돌린다
          if (pending.current === null) setValue(saved.current);
          notifySaveFailure(error, {
            onRetry: () => {
              setValue(target);
              return attempt(target);
            },
          });
        }
      }
      return attempt(next);
    },
    [settings],
  );

  const flush = useCallback(() => {
    const current = pending.current;
    if (!current) return;
    clearTimeout(current.timer);
    pending.current = null;
    if (current.value !== saved.current) void save(current.value);
  }, [save]);

  // 화면을 떠나기 전에 바꾼 값은 바로 저장한다
  useEffect(() => flush, [flush]);

  const change = (next: number | null) => {
    if (next === null) return;
    setValue(next);
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { timer: setTimeout(flush, REST_SAVE_DEBOUNCE_MS), value: next };
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{T.restDefault}</span>
      <DurationInput
        {...REST_RANGE}
        label={T.restDefault}
        value={value}
        onChange={change}
        disabled={value === null}
        clamp
      />
      <FilterChipGroup
        type="single"
        label={T.restPresets}
        options={REST_PRESETS}
        value={value === null ? '' : String(value)}
        onChange={(next) => change(Number(next))}
        disabled={value === null}
      />
    </div>
  );
}
