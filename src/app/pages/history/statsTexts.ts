// S-13 통계 문구 (T7 4.3·4.4·5.2절, 6장, IA 3.4절)
import type { StatsRange } from '@/domain/stats';

export const RANGE_LABELS: Record<StatsRange, string> = {
  '4w': '4주',
  '12w': '12주',
  '1y': '1년',
  all: '전체',
};

export const STATS_TEXTS = {
  title: '통계',
  rangeFilter: '기간',

  emptyTitle: '통계를 낼 기록이 부족해요',
  emptyDescription: '운동을 1회 이상 마치면 보여요',

  weeklyVolume: '주간 볼륨',
  monthlyVolume: '월간 볼륨',
  thisWeek: '이번 주',
  thisMonth: '이번 달',
  vsLastWeek: '지난주 대비',
  vsLastMonth: '지난달 대비',
  noSessionsInRange: '이 기간에는 운동 기록이 없어요',
  showAllRange: '전체 기간 보기',
  noWeightReps: '이 기간에 기록한 중량 운동이 없어요',
  noWeightRepsDescription: '볼륨은 중량 × 횟수 운동만 집계해요',

  muscleSets: '부위별 세트 수',
  showAllMuscles: '모든 부위 보기',

  exerciseVolume: '운동별 볼륨',
  exerciseVolumeTop: '(상위 5개)',
  showAll: '모두 보기',
  unknownExercise: '알 수 없는 운동',

  oneRepMax: '추정 1RM 추이',
  exerciseSelect: '운동 선택',
  latest: '최근',
  best: '기간 최고',
  noOneRepMax: '추정 1RM을 계산할 세트가 없어요',
  noOneRepMaxDescription: '중량 운동을 1~12회로 기록하면 계산돼요',
  exerciseDetail: '운동 상세',

  showTable: '표로 보기',
  hideTable: '표 닫기',
  colPeriod: '기간',
  colVolume: '볼륨',
  colSessions: '세션',
  colDate: '날짜',
  colOneRepMax: '추정 1RM',
  colBasis: '근거 세트',
  colMuscle: '부위',
  colSets: '세트 수',
  sessionCount: (count: number) => `${count}회`,
} as const;
