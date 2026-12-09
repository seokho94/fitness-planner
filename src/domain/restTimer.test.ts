import { describe, expect, it } from 'vitest';
import { restRemainingSec } from './restTimer';

describe('restRemainingSec (T6 4.4.3절)', () => {
  const endsAt = '2026-10-07T09:01:30.000Z';
  const at = (iso: string) => Date.parse(iso);

  it('남은 밀리초를 초 단위로 올림한다', () => {
    expect(restRemainingSec(endsAt, at('2026-10-07T09:00:00.000Z'))).toBe(90);
    expect(restRemainingSec(endsAt, at('2026-10-07T09:00:00.001Z'))).toBe(90);
    expect(restRemainingSec(endsAt, at('2026-10-07T09:00:01.000Z'))).toBe(89);
    expect(restRemainingSec(endsAt, at('2026-10-07T09:01:29.999Z'))).toBe(1);
  });

  it('종료 예정 시각이 지나면 0이다', () => {
    expect(restRemainingSec(endsAt, at('2026-10-07T09:01:30.000Z'))).toBe(0);
    expect(restRemainingSec(endsAt, at('2026-10-07T10:00:00.000Z'))).toBe(0);
  });

  it('시계를 되돌려 3600초를 넘으면 3600으로 보인다', () => {
    expect(restRemainingSec(endsAt, at('2026-10-07T07:00:00.000Z'))).toBe(3600);
  });
});
