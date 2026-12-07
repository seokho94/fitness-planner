// 지표별 축·툴팁 형식 (T7 7.3~7.4절)
import { formatCompact, formatDecimal, formatDuration, formatInteger, formatKg } from './format';

export type ChartMetric =
  | 'volume'
  | 'totalReps'
  | 'totalDuration'
  | 'oneRm'
  | 'maxReps'
  | 'maxDuration';

export type MetricSpec = {
  /** 요약·카드에 쓰는 지표 이름 */
  name: string;
  /** 툴팁 값 앞 라벨 (`볼륨 3,790 kg`, `최고 10회`) */
  tooltipLabel: string;
  /** 축 위 단위 표시. 없으면 표시하지 않는다 */
  unit?: string;
  formatValue: (value: number) => string;
  formatTick: (value: number) => string;
  allowDecimals: boolean;
};

const formatReps = (value: number) => `${formatInteger(value)}회`;

export const METRICS: Record<ChartMetric, MetricSpec> = {
  volume: {
    name: '볼륨',
    tooltipLabel: '볼륨',
    unit: 'kg',
    formatValue: formatKg,
    formatTick: formatCompact,
    allowDecimals: false,
  },
  totalReps: {
    name: '총 횟수',
    tooltipLabel: '총 횟수',
    unit: '회',
    formatValue: formatReps,
    formatTick: formatInteger,
    allowDecimals: false,
  },
  totalDuration: {
    name: '총 시간',
    tooltipLabel: '총 시간',
    formatValue: formatDuration,
    formatTick: formatDuration,
    allowDecimals: false,
  },
  oneRm: {
    name: '추정 1RM',
    tooltipLabel: '추정 1RM',
    unit: 'kg',
    formatValue: (v) => `${formatDecimal(v)} kg`,
    formatTick: formatInteger,
    allowDecimals: false,
  },
  maxReps: {
    name: '최고 횟수',
    tooltipLabel: '최고',
    unit: '회',
    formatValue: formatReps,
    formatTick: formatInteger,
    allowDecimals: false,
  },
  maxDuration: {
    name: '최장 시간',
    tooltipLabel: '최장',
    formatValue: formatDuration,
    formatTick: formatDuration,
    allowDecimals: false,
  },
};

/** 1RM Y축: [floor((min − 5) / 5) × 5, ceil((max + 5) / 5) × 5], 0 미만이면 0 (T7 7.3절) */
export function oneRmDomain(values: readonly number[]): [number, number] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return [Math.max(0, Math.floor((min - 5) / 5) * 5), Math.ceil((max + 5) / 5) * 5];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 선 차트 X축. 점 1개면 앞뒤 3일로 넓혀 가운데 그린다 (T7 7.3절) */
export function timeDomain(times: readonly number[]): [number, number] {
  const min = Math.min(...times);
  const max = Math.max(...times);
  return min === max ? [min - 3 * DAY_MS, max + 3 * DAY_MS] : [min, max];
}
