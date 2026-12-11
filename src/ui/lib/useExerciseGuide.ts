import { useMemo } from 'react';
import { resolveMuscleHighlight, type MuscleHighlight } from '@/data/seed/exerciseGuide';
import type { MuscleGroup } from '@/domain/enums';

/** 운동의 설명 항목과 근육 지도 값. 항목이 없으면 상위 그룹 단위 대체 값을 쓴다 */
export function useExerciseGuide(exercise: {
  id: string;
  isCustom: boolean;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: readonly MuscleGroup[];
}): MuscleHighlight {
  const { id, isCustom, primaryMuscle, secondaryMuscles } = exercise;
  const secondaryKey = secondaryMuscles.join(',');
  return useMemo(
    () =>
      resolveMuscleHighlight({
        id,
        isCustom,
        primaryMuscle,
        secondaryMuscles: secondaryKey ? (secondaryKey.split(',') as MuscleGroup[]) : [],
      }),
    [id, isCustom, primaryMuscle, secondaryKey],
  );
}
