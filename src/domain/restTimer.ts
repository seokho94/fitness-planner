// 휴식 타이머 계산 (T6 4.4.3절). 남은 시간은 매번 종료 예정 시각에서 다시 구한다.
import type { IsoDateTime } from './types';

/** 남은 시간 표시 상한. 기기 시계를 되돌리면 이보다 커질 수 있다(T6 4.4.3절) */
export const REST_MAX_DISPLAY_SEC = 3600;
/** 화면이 남은 시간을 다시 계산하는 간격(T6 4.4.3절) */
export const REST_TICK_MS = 250;
/** S-09 `-15초`·`+15초` 한 번의 조절량(T6 5.2절) */
export const REST_ADJUST_SEC = 15;
/** 시트 종료 화면을 저절로 닫기까지(T6 3.2절 종료 #2) */
export const REST_FINISHED_AUTO_CLOSE_MS = 5000;
/** 시트가 닫혀 있을 때 헤더 "휴식 끝"을 보이는 시간(T6 3.2절) */
export const REST_NOTICE_MS = 3000;

/** `max(0, ceil((endsAt - now) / 1000))`, 상한 3600초 */
export function restRemainingSec(endsAt: IsoDateTime, nowMs: number): number {
  const sec = Math.ceil((Date.parse(endsAt) - nowMs) / 1000);
  return Math.min(REST_MAX_DISPLAY_SEC, Math.max(0, sec));
}
