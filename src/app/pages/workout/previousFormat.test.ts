import { describe, expect, it } from 'vitest';
import { previousCell } from './previousFormat';

const values = (weight: number | null, reps: number | null, durationSec: number | null) => ({
  weight,
  reps,
  durationSec,
});

describe('previousCell (T6 4.5.3절)', () => {
  it('WEIGHT_REPS는 `60 kg × 10` 형식이고 단위를 풀어 읽는다', () => {
    expect(previousCell(values(60, 10, null), 'WEIGHT_REPS')).toEqual({
      text: '60 kg × 10',
      label: '지난 기록 60킬로그램 10회',
    });
    expect(previousCell(values(57.5, 8, null), 'WEIGHT_REPS').text).toBe('57.5 kg × 8');
    expect(previousCell(values(0, 15, null), 'WEIGHT_REPS').text).toBe('0 kg × 15');
  });

  it('REPS_ONLY는 `12회` 형식이다', () => {
    expect(previousCell(values(null, 12, null), 'REPS_ONLY')).toEqual({
      text: '12회',
      label: '지난 기록 12회',
    });
  });

  it('DURATION은 `mm:ss`, 60분 이상은 `h:mm:ss`다', () => {
    expect(previousCell(values(null, null, 90), 'DURATION')).toEqual({
      text: '01:30',
      label: '지난 기록 1분 30초',
    });
    expect(previousCell(values(null, null, 3900), 'DURATION')).toEqual({
      text: '1:05:00',
      label: '지난 기록 1시간 5분',
    });
    expect(previousCell(values(null, null, 45), 'DURATION').label).toBe('지난 기록 45초');
  });

  it('이전 세트가 없거나 필수 값이 비었으면 `–`다', () => {
    expect(previousCell(undefined, 'WEIGHT_REPS')).toEqual({ text: '–', label: '지난 기록 없음' });
    expect(previousCell(values(null, 10, null), 'WEIGHT_REPS').text).toBe('–');
    expect(previousCell(values(60, null, null), 'REPS_ONLY').text).toBe('–');
  });
});
