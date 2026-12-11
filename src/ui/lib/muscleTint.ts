import type { MuscleGroup } from '@/domain/enums';

/** 부위 색 토큰 이름 (globals.css의 --muscle-*) */
const MUSCLE_VAR: Record<MuscleGroup, string> = {
  CHEST: 'chest',
  BACK: 'back',
  SHOULDERS: 'shoulders',
  BICEPS: 'biceps',
  TRICEPS: 'triceps',
  FOREARMS: 'forearms',
  ABS: 'abs',
  QUADRICEPS: 'quadriceps',
  HAMSTRINGS: 'hamstrings',
  GLUTES: 'glutes',
  CALVES: 'calves',
  FULL_BODY: 'full-body',
  CARDIO: 'cardio',
};

/** 부위 색 CSS 값 (라이트·다크 테마는 토큰이 처리한다) */
export function muscleColorVar(muscle: MuscleGroup): string {
  return `var(--muscle-${MUSCLE_VAR[muscle]})`;
}

/** 주 근육 색의 옅은 톤 타일 배경 (exercise-media.md 5.1절) */
export function muscleTint(muscle: MuscleGroup): string {
  return `color-mix(in oklch, var(--muscle-${MUSCLE_VAR[muscle]}) 14%, var(--background))`;
}
