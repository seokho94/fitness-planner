// S-14 체성분 차트의 계열 모양·X축·툴팁 값 (T8 5.1.2절, S2 8.2절)
import { addDays, addMonths, differenceInCalendarDays } from 'date-fns';
import {
  bodyPeriodDays,
  type BodyPeriod,
  type BodySeries,
  type BodyTrendPoint,
} from '@/domain/bodyTrend';
import { parseLocalDate } from '@/domain/date';
import { formatBodyFatPercent, formatBodyKg } from '@/domain/format';
import { formatTickMonthDay } from './format';
import { CHART_COLORS } from './palette';

type DotSymbol = 'circle' | 'square' | 'triangle';

export interface BodySeriesSpec {
  label: string;
  color: string;
  strokeWidth: number;
  strokeDasharray?: string;
  symbol: DotSymbol;
}

/**
 * 계열별 색·선·점 모양 (S2 8.2절). 같은 지표는 어느 보기에서든 같은 색이고,
 * 색만으로 구분하지 않도록 선 모양(실선 / 굵은 실선 / 점선)과 점 모양을 함께 바꾼다.
 */
export const BODY_SERIES: Record<BodySeries, BodySeriesSpec> = {
  weight: { label: '체중', color: CHART_COLORS.weight, strokeWidth: 2, symbol: 'circle' },
  muscle: { label: '골격근량', color: CHART_COLORS.muscle, strokeWidth: 3, symbol: 'square' },
  fatMass: {
    label: '체지방량',
    color: CHART_COLORS.fat,
    strokeWidth: 2,
    strokeDasharray: '6 4',
    symbol: 'triangle',
  },
  fatPct: { label: '체지방률', color: CHART_COLORS.fat, strokeWidth: 2, symbol: 'circle' },
};

/** 툴팁 값 줄: 체중·체지방률·골격근량·체지방량, 없는 값은 `–` (T8 5.1절 #5) */
export function bodyTooltipLines(point: BodyTrendPoint): string[] {
  return [
    `체중 ${formatBodyKg(point.weight)}`,
    `체지방률 ${formatBodyFatPercent(point.fatPct)}`,
    `골격근량 ${formatBodyKg(point.muscle)}`,
    `체지방량 ${formatBodyKg(point.fatMass)}`,
  ];
}

export interface BodyTimeAxis {
  domain: [number, number];
  ticks: number[];
  format: (t: number) => string;
}

const formatTickYearMonth = (t: number): string => {
  const d = new Date(t);
  return `${String(d.getFullYear() % 100).padStart(2, '0')}/${d.getMonth() + 1}`;
};

/**
 * X축: [시작일, 오늘] 고정 시간 축과 눈금 (T8 5.1.2절 기간 표).
 * 1개월 이하는 주 단위 `M/d`, 4개월 이하는 월 단위 `M/d`, 그보다 길면 2~3개월(전체는 눈금 5개 안팎) 단위 `yy/M`.
 */
export function bodyTimeAxis(period: BodyPeriod): BodyTimeAxis {
  const start = parseLocalDate(period.start);
  const end = parseLocalDate(period.end);
  const ticks: number[] = [];
  const days = bodyPeriodDays(period);
  let format = formatTickMonthDay as (t: number) => string;

  if (days <= 32) {
    for (let d = start; d <= end; d = addDays(d, 7)) ticks.push(d.getTime());
  } else if (days <= 125) {
    for (let d = start; d <= end; d = addMonths(start, ticks.length)) ticks.push(d.getTime());
  } else {
    const months = Math.ceil(differenceInCalendarDays(end, start) / 30);
    const step = period.range === '1y' ? 3 : Math.max(2, Math.ceil(months / 4));
    for (let i = 0, d = start; d <= end; i += 1, d = addMonths(start, i * step))
      ticks.push(d.getTime());
    format = formatTickYearMonth;
  }
  // 시작일과 오늘이 같으면(전체, 기록 1건) 축이 0폭이 되지 않게 하루씩 넓힌다.
  const domain: [number, number] =
    start.getTime() === end.getTime()
      ? [addDays(start, -1).getTime(), addDays(end, 1).getTime()]
      : [start.getTime(), end.getTime()];
  return { domain, ticks, format };
}
