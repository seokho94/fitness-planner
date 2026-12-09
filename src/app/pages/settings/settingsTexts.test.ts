import { describe, expect, it } from 'vitest';
import { formatBytes, restSavedText, themeHint, truncateFileName } from './settingsTexts';

describe('S-16 문구', () => {
  it('휴식 시간 저장 토스트는 마지막 숫자 받침에 맞춰 로/으로를 붙인다 (AC-ST-2)', () => {
    expect(restSavedText('01:45')).toBe('휴식 시간을 01:45로 바꿨어요');
    expect(restSavedText('01:30')).toBe('휴식 시간을 01:30으로 바꿨어요');
    expect(restSavedText('02:00')).toBe('휴식 시간을 02:00으로 바꿨어요');
    expect(restSavedText('00:16')).toBe('휴식 시간을 00:16으로 바꿨어요');
    expect(restSavedText('00:13')).toBe('휴식 시간을 00:13으로 바꿨어요');
    expect(restSavedText('00:17')).toBe('휴식 시간을 00:17로 바꿨어요');
  });

  it('테마 보조 문구 (T9 5.1절 #5)', () => {
    expect(themeHint('system', 'dark')).toBe('기기 설정을 따라요 (지금: 다크)');
    expect(themeHint('system', 'light')).toBe('기기 설정을 따라요 (지금: 라이트)');
    expect(themeHint('light', 'light')).toBe('항상 밝은 화면으로 보여요');
    expect(themeHint('dark', 'dark')).toBe('항상 어두운 화면으로 보여요');
  });

  it('사용량은 MB·GB 소수 첫째 자리 (T9 5.1절 #11)', () => {
    expect(formatBytes(3.2 * 1024 ** 2)).toBe('3.2 MB');
    expect(formatBytes(1.2 * 1024 ** 3)).toBe('1.2 GB');
    expect(formatBytes(0)).toBe('0.0 MB');
  });

  it('파일명이 36칸을 넘으면 앞부분을 ...으로 줄인다 (T9 3.10절 A #1)', () => {
    const name = 'fitness-planner-backup-20260924-211000.json';
    const short = truncateFileName(name);
    expect(short).toHaveLength(36);
    expect(short.startsWith('...')).toBe(true);
    expect(short.endsWith('backup-20260924-211000.json')).toBe(true);
    expect(truncateFileName('a.json')).toBe('a.json');
  });
});
