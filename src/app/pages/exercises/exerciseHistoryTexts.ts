// S-03 추이·기록 영역 문구 (T7 4.2절, 6장)
import type { ExerciseMetric, StatsRange } from '@/domain/stats';

export const METRIC_LABELS: Record<ExerciseMetric, string> = {
  e1rm: '추정 1RM',
  volume: '볼륨',
  maxReps: '최고 횟수',
  totalReps: '총 횟수',
  maxDuration: '최장 시간',
  totalDuration: '총 시간',
};

export const RANGE_LABELS: Record<StatsRange, string> = {
  '4w': '4주',
  '12w': '12주',
  '1y': '1년',
  all: '전체',
};

/** 차트 요약(aria-label)의 기간 이름 */
export const RANGE_PERIOD_LABELS: Record<StatsRange, string> = {
  '4w': '최근 4주',
  '12w': '최근 12주',
  '1y': '최근 1년',
  all: '전체 기간',
};

export const HISTORY_TEXTS = {
  metricTabs: '추이 지표',
  rangeFilter: '기간',
  latest: '최근',
  periodBest: '기간 최고',
  periodLongest: '기간 최장',
  periodTotal: '기간 합계',
  showTable: '표로 보기',
  showChart: '차트로 보기',
  tableDate: '날짜',
  tableValue: '값',
  tableBasis: '근거 세트',
  records: '기록',
  recordList: '기록 목록',
  more: '더 보기',
  excluded: '집계 제외',
  warmupMark: 'W',
  overRepsNote: '12회 초과는 1RM에서 빠져요',
  zeroKgNote: '0 kg은 1RM에서 빠져요',
  emptyTitle: '아직 이 운동 기록이 없어요',
  emptyDescription: '세션에서 기록하면 추이가 보여요',
  rangeEmptyTitle: '이 기간에는 기록이 없어요',
  showAllRange: '전체 기간 보기',
  noOneRmTitle: '추정 1RM을 계산할 세트가 없어요',
  noOneRmDescription: '1~12회, 0 kg보다 무거운 세트로 계산해요',
} as const;
