import { describe, expect, it } from 'vitest';
import {
  DURATION_PRESETS,
  NUMBER_STEPPER_PRESETS,
  canStep,
  commitInput,
  parseDecimalInput,
  spokenDuration,
  stepValue,
  withUnit,
} from './stepper';

const { weight, reps, rpe, bodyWeight } = NUMBER_STEPPER_PRESETS;
const { rest } = DURATION_PRESETS;

describe('stepValue', () => {
  it('휴식 시간(snap)은 10 → + → 15, 15 → - → 10', () => {
    expect(stepValue(10, 1, rest)).toBe(15);
    expect(stepValue(15, -1, rest)).toBe(10);
    expect(stepValue(15, 1, rest)).toBe(30);
    expect(stepValue(20, -1, rest)).toBe(15);
  });

  it('snap=false면 현재 값에 step을 더한다(10 → + → 25)', () => {
    expect(stepValue(10, 1, { ...rest, snap: false })).toBe(25);
  });

  it('중량 999.5에서 + 2.5를 누르면 1000에서 멈춘다', () => {
    expect(stepValue(999.5, 1, weight)).toBe(1000);
    expect(stepValue(1000, 1, weight)).toBe(1000);
  });

  it('min 아래로 내려가지 않는다', () => {
    expect(stepValue(1, -1, weight)).toBe(0);
    expect(stepValue(6, -1, rpe)).toBe(6);
    expect(stepValue(600, 1, rest)).toBe(600);
  });

  it('소수 step의 부동소수 오차를 precision으로 정리한다', () => {
    expect(stepValue(72.3, 1, bodyWeight)).toBe(72.4);
    expect(stepValue(0.3, -1, { ...bodyWeight, min: 0 })).toBe(0.2);
  });

  it('빈 칸(null)은 min에서 시작한다', () => {
    expect(stepValue(null, 1, reps)).toBe(1);
    expect(stepValue(null, 1, rest)).toBe(15);
  });
});

describe('canStep', () => {
  it('경계에서는 해당 방향만 막는다', () => {
    expect(canStep(1000, 1, weight)).toBe(false);
    expect(canStep(1000, -1, weight)).toBe(true);
    expect(canStep(0, -1, weight)).toBe(false);
    expect(canStep(null, -1, weight)).toBe(true);
  });
});

describe('parseDecimalInput', () => {
  it('쉼표를 소수점으로 바꾸고 빈 칸은 null', () => {
    expect(parseDecimalInput('62,5')).toBe(62.5);
    expect(parseDecimalInput(' 60 ')).toBe(60);
    expect(parseDecimalInput('.5')).toBe(0.5);
    expect(parseDecimalInput('')).toBeNull();
  });

  it('숫자가 아니면 NaN', () => {
    expect(parseDecimalInput('abc')).toBeNaN();
    expect(parseDecimalInput('1e3')).toBeNaN();
    expect(parseDecimalInput('1.2.3')).toBeNaN();
  });
});

describe('commitInput', () => {
  it('clamp=true면 범위로 자르고 precision으로 반올림한다', () => {
    expect(commitInput(2000, weight, true)).toEqual({
      kind: 'value',
      value: 1000,
      outOfRange: false,
    });
    expect(commitInput(61.257, weight, true)).toEqual({
      kind: 'value',
      value: 61.26,
      outOfRange: false,
    });
  });

  it('clamp=false면 자르지 않고 범위 밖임을 알린다', () => {
    expect(commitInput(400, bodyWeight, false)).toEqual({
      kind: 'value',
      value: 400,
      outOfRange: true,
    });
  });

  it('빈 칸과 잘못된 입력을 구분한다', () => {
    expect(commitInput(null, weight, true)).toEqual({ kind: 'empty' });
    expect(commitInput(Number.NaN, weight, true)).toEqual({ kind: 'invalid' });
  });
});

describe('단위·읽기 문구', () => {
  it('영문 단위는 띄우고 한글 단위·%는 붙인다', () => {
    expect(withUnit('2.5', 'kg')).toBe('2.5 kg');
    expect(withUnit('1', '회')).toBe('1회');
    expect(withUnit('0.1', '%')).toBe('0.1%');
    expect(withUnit('0.5', '')).toBe('0.5');
  });

  it('초를 읽기 쉬운 단위로 바꾼다', () => {
    expect(spokenDuration(15)).toBe('15초');
    expect(spokenDuration(90)).toBe('1분 30초');
    expect(spokenDuration(3600)).toBe('1시간');
    expect(spokenDuration(0)).toBe('0초');
  });
});

describe('항목별 기본 설정 (IA 3.1절 표)', () => {
  it('중량·횟수 max는 1000, 휴식 시간은 15초 snap', () => {
    expect(weight).toMatchObject({ step: 2.5, min: 0, max: 1000, precision: 2, unit: 'kg' });
    expect(reps).toMatchObject({ step: 1, min: 0, max: 1000, precision: 0, unit: '회' });
    expect(rest).toMatchObject({ step: 15, min: 10, max: 600, snap: true });
    expect(DURATION_PRESETS.targetDuration).toMatchObject({ step: 5, min: 5, max: 3600 });
    expect(DURATION_PRESETS.setDuration).toMatchObject({ step: 15, min: 0, max: 86400 });
  });
});
