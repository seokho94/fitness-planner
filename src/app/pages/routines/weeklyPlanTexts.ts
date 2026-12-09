// S-07 주간 계획 문구 (T5 5장)
import type { DayOfWeek } from '@/domain/types';
import type { DayStatus, WeekProgress } from '@/domain/weekStatus';
import { objectParticle } from '../exercises/exerciseTexts';

/** 저장 요일(0=일) → 한 글자 이름 (T5 2.2절) */
export const DAY_SHORT_NAMES: Record<DayOfWeek, string> = {
  0: '일',
  1: '월',
  2: '화',
  3: '수',
  4: '목',
  5: '금',
  6: '토',
};

/** 시트 제목·토스트에 쓰는 `목요일` */
export function dayName(dayOfWeek: DayOfWeek): string {
  return `${DAY_SHORT_NAMES[dayOfWeek]}요일`;
}

export const WEEKLY_PLAN_TEXTS = {
  title: '주간 계획',
  prevWeek: '이전 주',
  nextWeek: '다음 주',
  toThisWeek: '이번 주로',
  thisWeek: '이번 주',
  otherWeek: '이 주',
  today: '오늘',
  rest: '휴식',
  unassigned: '배정 없음',
  hint: '요일을 누르면 루틴을 바꿀 수 있어요',
  noPlans: '요일을 눌러 루틴을 배정해 보세요',
  noRoutines: '배정할 루틴이 없어요',
  createRoutine: '루틴 만들기',
  sheetTitle: (day: DayOfWeek) => `${dayName(day)} 루틴`,
  sheetDescription: (day: DayOfWeek) => `매주 ${dayName(day)}에 할 루틴을 고르세요`,
  restOption: '휴식 (배정 없음)',
  editRoutine: '루틴 편집',
  exerciseCount: (count: number) => `운동 ${count}개`,
  assigned: (day: DayOfWeek, routineName: string) =>
    `${dayName(day)}에 ${routineName}${objectParticle(routineName)} 배정했어요`,
  rested: (day: DayOfWeek) => `${dayName(day)}${objectParticle(dayName(day))} 휴식일로 바꿨어요`,
  routineDeleted: '삭제된 루틴이에요. 다른 루틴을 골라 주세요',
  saveFailed: '저장하지 못했어요',
  alreadyChanged: '이미 다른 루틴이 배정되어 되돌리지 않았어요',
  undoFailed: '되돌리지 못했어요',
  completionsFailed: '완료 현황을 불러오지 못했어요',
} as const;

/** 요일 상태 문구 (T5 7.2절 표). S-07 행은 휴식·`none`을 비워 두고, 홈 요일 줄은 `휴식`을 화면 읽기용으로 쓴다 */
export const DAY_STATUS_LABELS: Record<DayStatus, string> = {
  completed: '완료',
  today: '오늘',
  missed: '놓침',
  planned: '예정',
  rest: '휴식',
  none: '',
};

/**
 * 완료 요약 (T5 7.2절). 배정이 있으면 `2/4 완료`, 없으면 `운동 N회`.
 * 앞의 `이번 주`·`이 주`는 화면이 붙인다(S-07 5.3절 #3, S-01 블록 ③ 제목).
 */
export function formatWeekSummary(
  progress: Pick<WeekProgress, 'assignedCount' | 'completedCount' | 'sessionCount'>,
): string {
  const { assignedCount, completedCount, sessionCount } = progress;
  if (assignedCount === 0) return `운동 ${sessionCount}회`;
  return `${completedCount}/${assignedCount} 완료`;
}
