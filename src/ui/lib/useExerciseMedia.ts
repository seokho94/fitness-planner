import { useMemo } from 'react';
import { findExerciseMedia } from '@/data/seed/exerciseMedia';
import type { ExerciseMediaEntry } from '@/domain/schemas';

/** 시드 `code`와 `isCustom`으로 운동 미디어를 고른다. 없으면 null이고 화면은 대체 이미지를 쓴다 */
export function useExerciseMedia(exercise: {
  id: string;
  isCustom: boolean;
}): ExerciseMediaEntry | null {
  const { id, isCustom } = exercise;
  return useMemo(() => findExerciseMedia({ id, isCustom }), [id, isCustom]);
}
