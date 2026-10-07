// 현재 시각 추상화. 테스트에서는 고정 clock을 주입한다.
import type { IsoDateTime } from './types';

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};

/** 항상 같은 시각을 돌려주는 clock (테스트용) */
export function fixedClock(at: Date | IsoDateTime): Clock {
  const ms = new Date(at).getTime();
  return { now: () => new Date(ms) };
}

/** 현재 시각을 UTC ISO 8601 문자열(`YYYY-MM-DDTHH:mm:ss.sssZ`)로 돌려준다 (T1 1.2절). */
export function nowIso(clock: Clock = systemClock): IsoDateTime {
  return clock.now().toISOString();
}
