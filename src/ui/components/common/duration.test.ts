import { describe, expect, it } from 'vitest';
import { formatDurationInput, parseDurationInput } from './duration';
import { DURATION_PRESETS, commitInput } from './stepper';

describe('formatDurationInput (IA 3.1.1절 표시)', () => {
  it('mm:ss로 표시하고 단위 글자를 붙이지 않는다', () => {
    expect(formatDurationInput(90)).toBe('01:30');
    expect(formatDurationInput(45)).toBe('00:45');
    expect(formatDurationInput(600)).toBe('10:00');
  });

  it('60분 이상은 h:mm:ss', () => {
    expect(formatDurationInput(3600)).toBe('1:00:00');
    expect(formatDurationInput(3912)).toBe('1:05:12');
    expect(formatDurationInput(86400)).toBe('24:00:00');
  });

  it('빈 칸은 빈 문자열', () => {
    expect(formatDurationInput(null)).toBe('');
  });
});

describe('parseDurationInput (IA 3.1.1절 직접 입력)', () => {
  it('m:ss와 초 정수를 받는다', () => {
    expect(parseDurationInput('1:30')).toBe(90);
    expect(parseDurationInput('01:30')).toBe(90);
    expect(parseDurationInput('90')).toBe(90);
  });

  it('초 자리가 60 이상이면 분으로 올린다(0:90 → 01:30)', () => {
    expect(parseDurationInput('0:90')).toBe(90);
    expect(formatDurationInput(parseDurationInput('0:90'))).toBe('01:30');
  });

  it('표시 형식 h:mm:ss도 다시 받는다', () => {
    expect(parseDurationInput('1:05:12')).toBe(3912);
  });

  it('빈 칸은 null, 형식이 틀리면 NaN', () => {
    expect(parseDurationInput('  ')).toBeNull();
    expect(parseDurationInput('1분')).toBeNaN();
    expect(parseDurationInput('1:')).toBeNaN();
    expect(parseDurationInput('1.5')).toBeNaN();
  });
});

describe('용도별 범위 (IA 3.1.1절 표)', () => {
  type Preset = (typeof DURATION_PRESETS)[keyof typeof DURATION_PRESETS];
  const commit = (text: string, preset: Preset) =>
    commitInput(parseDurationInput(text), preset, true);

  it('휴식 시간은 0:10 ~ 10:00으로 자른다', () => {
    expect(commit('5', DURATION_PRESETS.rest)).toMatchObject({ value: 10 });
    expect(commit('20:00', DURATION_PRESETS.rest)).toMatchObject({ value: 600 });
    expect(commit('1:30', DURATION_PRESETS.rest)).toMatchObject({ value: 90 });
  });

  it('루틴 목표 시간은 0:05 ~ 60:00', () => {
    expect(commit('0:01', DURATION_PRESETS.targetDuration)).toMatchObject({ value: 5 });
    expect(commit('61:00', DURATION_PRESETS.targetDuration)).toMatchObject({ value: 3600 });
  });

  it('세트 시간은 0:00 ~ 1440:00', () => {
    expect(commit('0', DURATION_PRESETS.setDuration)).toMatchObject({ value: 0 });
    expect(commit('1441:00', DURATION_PRESETS.setDuration)).toMatchObject({ value: 86400 });
  });
});
