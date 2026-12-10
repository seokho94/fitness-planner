// 기본 운동 시드 넣기 (T3 3.3절, LC 2.2절 3단계)
import type { Exercise } from '../../domain/types';
import { seedExercises } from '../seed/exerciseSeed';
import type { FitnessDb } from './db';

/**
 * 시드 id 중 DB에 레코드가 없는 것만 넣고 넣은 개수를 돌려준다. 있는 레코드는 soft delete 여부와 관계없이 건드리지 않는다.
 * 여러 탭이 동시에 실행해도 겹치지 않도록 읽기와 넣기를 한 `rw` 트랜잭션에서 한다(LC 2.2절).
 */
export function ensureSeed(
  db: FitnessDb,
  exercises: readonly Exercise[] = seedExercises(),
): Promise<number> {
  return db.transaction('rw', db.exercises, async () => {
    const existing = await db.exercises.bulkGet(exercises.map((e) => e.id));
    const missing = exercises.filter((_, i) => existing[i] === undefined);
    if (missing.length > 0) await db.exercises.bulkAdd(missing);
    return missing.length;
  });
}
