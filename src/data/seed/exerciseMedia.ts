// 운동 미디어 조회 (docs/1.architectur/mvp-design/exercise-media.md 2장)
import { ExerciseMediaManifestSchema, type ExerciseMediaEntry } from '../../domain/schemas';
import manifestJson from './exerciseMedia.v1.json';
import { EXERCISE_SEED } from './exerciseSeed';

const manifest = ExerciseMediaManifestSchema.parse(manifestJson);

const mediaByCode = new Map<string, ExerciseMediaEntry>(manifest.entries.map((e) => [e.code, e]));
const codeById = new Map<string, string>(EXERCISE_SEED.exercises.map((e) => [e.id, e.code]));

/**
 * 운동의 미디어를 고른다. 사용자 정의 운동, 시드에 없는 운동, 프레임이 빈 항목은 null(대체 이미지).
 * 시드 `code`는 DB에 없으므로 운동 `id`로 시드에서 찾는다.
 */
export function findExerciseMedia(exercise: {
  id: string;
  isCustom: boolean;
}): ExerciseMediaEntry | null {
  if (exercise.isCustom) return null;
  const code = codeById.get(exercise.id);
  const entry = code ? mediaByCode.get(code) : undefined;
  return entry && entry.frames.length > 0 ? entry : null;
}
