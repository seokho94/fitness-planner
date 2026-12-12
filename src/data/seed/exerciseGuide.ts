// 운동 설명 조회 (docs/2.feature/exercise-detail-guide.md 3장)
import type { MuscleGroup } from '../../domain/enums';
import { ExerciseGuideManifestSchema, type ExerciseGuide } from '../../domain/schemas';
import manifestJson from './exerciseGuide.v1.json';
import { EXERCISE_SEED } from './exerciseSeed';

export const EXERCISE_GUIDES: ExerciseGuide[] = ExerciseGuideManifestSchema.parse(manifestJson);

const guideByCode = new Map<string, ExerciseGuide>(EXERCISE_GUIDES.map((g) => [g.code, g]));
const codeById = new Map<string, string>(EXERCISE_SEED.exercises.map((e) => [e.id, e.code]));

/** 시드 운동의 설명 항목. 사용자 정의 운동, 항목 없는 시드 운동은 null */
export function findExerciseGuide(exercise: {
  id: string;
  isCustom: boolean;
}): ExerciseGuide | null {
  if (exercise.isCustom) return null;
  const code = codeById.get(exercise.id);
  return (code && guideByCode.get(code)) || null;
}

export interface MuscleHighlight {
  /** guide: 세부 근육 단위, group: 상위 그룹 단위 대체 값 */
  kind: 'guide' | 'group';
  guide: ExerciseGuide | null;
  primaryGroups: MuscleGroup[];
  secondaryGroups: MuscleGroup[];
}

/** 근육 지도에 칠할 값. 항목이 없으면 운동의 primaryMuscle·secondaryMuscles를 그룹 단위로 돌려준다 */
export function resolveMuscleHighlight(exercise: {
  id: string;
  isCustom: boolean;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: readonly MuscleGroup[];
}): MuscleHighlight {
  const guide = findExerciseGuide(exercise);
  return {
    kind: guide ? 'guide' : 'group',
    guide,
    primaryGroups: [exercise.primaryMuscle],
    secondaryGroups: [...exercise.secondaryMuscles],
  };
}
