import { describe, expect, it } from 'vitest';
import { fixedClock, nowIso, systemClock } from './clock';

describe('clock', () => {
  it('주입한 clock의 시각을 UTC ISO 문자열로 돌려준다', () => {
    expect(nowIso(fixedClock('2026-10-02T09:30:00.000Z'))).toBe('2026-10-02T09:30:00.000Z');
  });

  it('고정 clock은 매번 새 Date를 돌려줘 호출자가 바꿔도 영향이 없다', () => {
    const clock = fixedClock(new Date('2026-10-02T09:30:00.000Z'));
    clock.now().setFullYear(2000);

    expect(clock.now().toISOString()).toBe('2026-10-02T09:30:00.000Z');
  });

  it('기본 clock은 시스템 시각을 YYYY-MM-DDTHH:mm:ss.sssZ 형식으로 돌려준다', () => {
    expect(systemClock.now()).toBeInstanceOf(Date);
    expect(nowIso()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
