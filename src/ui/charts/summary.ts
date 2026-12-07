// 차트 요약 텍스트 (T7 7.2절 접근성). 예: "주간 볼륨, 7월 13일부터 10월 4일까지 12주, 최고 9월 28일 주 3,790 kg"
import { formatMonthDay, formatRange } from './format';

export type SummaryParts = {
  /** 차트 이름(지표). 예: `주간 볼륨` */
  title: string;
  /** 화면이 정한 기간 이름. 예: `최근 12주` */
  periodLabel?: string;
  /** 데이터가 덮는 기간과 개수. 예: `7월 13일부터 10월 4일까지 12주` */
  extent: string;
  /** 최고값. 예: `최고 9월 28일 주 3,790 kg` */
  peak?: string;
};

export function buildChartSummary({ title, periodLabel, extent, peak }: SummaryParts): string {
  return [title, periodLabel, extent, peak].filter(Boolean).join(', ');
}

/** 시작·끝이 같은 날이면 `9월 30일`, 아니면 `9월 1일부터 9월 30일까지` */
export function formatExtent(start: number, end: number, count: string): string {
  const s = new Date(start);
  const e = new Date(end);
  const sameDay = s.toDateString() === e.toDateString();
  return `${sameDay ? formatMonthDay(s) : formatRange(s, e)} ${count}`;
}

/** 값이 가장 큰 항목(같으면 앞의 것) */
export function findPeak<T>(items: readonly T[], valueOf: (item: T) => number): T | undefined {
  let peak: T | undefined;
  for (const item of items) {
    if (peak === undefined || valueOf(item) > valueOf(peak)) peak = item;
  }
  return peak;
}
