// 테스트용 clock. 고정 시각에서 시작하고 테스트가 직접 옮긴다.
import type { Clock } from '../domain/clock';
import type { IsoDateTime } from '../domain/types';

/** 테스트 기준 시각 */
export const TEST_NOW: IsoDateTime = '2026-10-07T09:00:00.000Z';

export interface TestClock extends Clock {
  set(at: Date | IsoDateTime): void;
  advance(ms: number): void;
}

export function createTestClock(start: Date | IsoDateTime = TEST_NOW): TestClock {
  let ms = new Date(start).getTime();
  return {
    now: () => new Date(ms),
    set(at) {
      ms = new Date(at).getTime();
    },
    advance(delta) {
      ms += delta;
    },
  };
}
