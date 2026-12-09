// 루틴 목표값·요약·배정 요일 표시 (T5 2.1·2.2절). 숫자 형식은 format.ts를 따른다.
import { TEXT_LIMITS } from './constants';
import { DISPLAY_DAY_ORDER } from './date';
import type { TrackingType } from './enums';
import { formatReps, formatSetCount, formatTimer, formatWeight } from './format';
import type { DayOfWeek, RoutineExercise } from './types';

/** 한 글자 요일 이름 (`0=일 … 6=토`) */
export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  0: '일',
  1: '월',
  2: '화',
  3: '수',
  4: '목',
  5: '금',
  6: '토',
};

export type RoutineTargets = Pick<
  RoutineExercise,
  'targetSets' | 'targetReps' | 'targetWeight' | 'targetDurationSec'
>;

/** 운동 1개의 목표 한 줄: `4세트 × 8회, 60 kg`, `3세트 × 10회`, `3세트 × 01:00` (T5 2.1절) */
export function formatTargetSummary(trackingType: TrackingType, targets: RoutineTargets): string {
  const sets = formatSetCount(targets.targetSets);
  if (trackingType === 'DURATION') return `${sets} × ${formatTimer(targets.targetDurationSec)}`;
  const base = `${sets} × ${formatReps(targets.targetReps)}`;
  if (trackingType === 'WEIGHT_REPS' && targets.targetWeight !== null) {
    return `${base}, ${formatWeight(targets.targetWeight)}`;
  }
  return base;
}

/** 루틴 요약: `운동 N개, M세트`. 운동이 없으면 `운동 0개` (T5 2.1절, 4.1.1절) */
export function formatRoutineSummary(exerciseCount: number, setCount: number): string {
  if (exerciseCount === 0) return '운동 0개';
  return `운동 ${exerciseCount}개, ${formatSetCount(setCount)}`;
}

/** 배정 요일: 월요일 시작 순서로 `매주 월, 목, 일`. 없으면 `배정 없음` (T5 2.2절, 3.1절 #4) */
export function formatAssignedDays(days: readonly DayOfWeek[]): string {
  const ordered = DISPLAY_DAY_ORDER.filter((day) => days.includes(day));
  if (ordered.length === 0) return '배정 없음';
  return `매주 ${ordered.map((day) => DAY_SHORT_LABELS[day]).join(', ')}`;
}

/** 배정 요일만: `월, 목` (삭제 확인 문구용) */
export function formatDayList(days: readonly DayOfWeek[]): string {
  return DISPLAY_DAY_ORDER.filter((day) => days.includes(day))
    .map((day) => DAY_SHORT_LABELS[day])
    .join(', ');
}

const COPY_SUFFIX = ' (사본)';

/**
 * 복제한 루틴 이름: `{원본 이름} (사본)`. 이름 최대 길이를 넘으면 원본 이름 쪽을 잘라 맞춘다(T5 7.1절).
 * 길이는 입력칸 maxLength와 같은 UTF-16 단위로 센다.
 */
export function copyRoutineName(name: string): string {
  const room = TEXT_LIMITS.routineName.max - COPY_SUFFIX.length;
  const base = name.trim();
  const cut = base.length > room ? base.slice(0, room).trimEnd() : base;
  return `${cut}${COPY_SUFFIX}`;
}

/** 목적격 조사: 받침이 있으면 `을`, 없으면 `를`. 한글이 아니면 `를` */
export function withObjectParticle(word: string): string {
  const last = word.trim().at(-1);
  if (!last) return word;
  const code = last.charCodeAt(0) - 0xac00;
  const hasFinal = code >= 0 && code <= 0xd7a3 - 0xac00 && code % 28 !== 0;
  return `${word}${hasFinal ? '을' : '를'}`;
}
