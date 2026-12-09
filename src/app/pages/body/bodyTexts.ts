// S-14·S-15 체성분 화면 문구 (T8 3장, 5장)
import { formatMonthDay } from '@/domain/format';
import type { LocalDate } from '@/domain/types';

export const BODY_TEXTS = {
  newTitle: '측정 추가',
  editTitle: '측정 수정',
  measuredOn: '측정일',
  weight: '체중',
  bodyFatPercent: '체지방률',
  skeletalMuscle: '골격근량',
  bodyFatMass: '체지방량',
  note: '메모',
  notePlaceholder: '공복, 아침',
  required: '필수',
  optional: '선택',
  autoCalculated: '(자동 계산)',
  /** 새 측정에서 그 날짜 기록이 이미 있음 (T8 3.1절, 5.2절 변형 A) */
  dateExists: (date: LocalDate) => `${formatMonthDay(date)} 기록이 이미 있어요`,
  editExisting: '기존 기록 수정하기',
  /** 수정에서 다른 기록이 있는 날짜를 고름 (V-4) */
  dateTaken: (date: LocalDate) => `${formatMonthDay(date)}에는 이미 기록이 있어요`,
  overwriteTitle: (date: LocalDate) => `${formatMonthDay(date)} 기록을 바꿀까요?`,
  overwriteDescription: '이미 저장된 기록이 있어요. 입력한 값으로 바뀌어요.',
  overwriteConfirm: '바꾸기',
  cleared: '비움',
  overwritten: (date: LocalDate) => `${formatMonthDay(date)} 기록을 바꿨어요`,
  deleteTitle: '측정 기록을 삭제할까요?',
  deleteDescription: (date: LocalDate, weight: string) =>
    `${formatMonthDay(date)} 체중 ${weight} 기록이 삭제되고 그래프에서 빠져요.`,
  deleted: '측정 기록을 삭제했어요',
  restoreConflict: '같은 날짜에 새 기록이 있어 되돌릴 수 없어요',
  undoFailed: '되돌리지 못했어요',
  deletedRecord: '삭제된 기록이에요',
  // S-14 (T8 5.1절)
  screenTitle: '체성분',
  add: '측정 추가',
  rangeFilter: '기간',
  metricTabs: '지표',
  emptyTitle: '측정 기록이 없어요',
  emptyDescription: '체중만 입력해도 그래프가 그려져요',
  rangeEmpty: '이 기간에 측정 기록이 없어요',
  showAllRange: '전체 기간 보기',
  metricEmpty: (label: string) => `이 기간에 ${label} 기록이 없어요`,
  change: (period: string) => `${period} 변화`,
  decrease: '감소',
  increase: '증가',
  noChange: '변화 없음',
  measuredCount: (count: number) => `측정 ${count}회`,
  records: (count: number) => `측정 기록 ${count}건`,
  recordList: '측정 기록 목록',
  rowMenu: (date: string) => `${date} 기록 메뉴`,
  edit: '수정',
  delete: '삭제',
  legend: '계열 보이기',
  noRecord: '(기록 없음)',
} as const;

export const BODY_RANGE_LABELS = {
  '1m': '1개월',
  '3m': '3개월',
  '1y': '1년',
  all: '전체',
} as const;

export const BODY_METRIC_LABELS = {
  weight: '체중',
  composition: '골격근/지방',
  fatPercent: '체지방률',
} as const;
