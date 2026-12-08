// S-07 주간 계획 문구 (T5 5장)
import type { DayOfWeek } from '@/domain/types';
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
} as const;
