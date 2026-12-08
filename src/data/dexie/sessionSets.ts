// SessionRepository·SetRepository가 함께 쓰는 세션 상태 검사와 세트 순서 정리 (T1 2.6·7.1절)
import { SessionNotInProgressError } from '../../domain/errors';
import type { IsoDateTime, UUID, WorkoutSession, WorkoutSet } from '../../domain/types';
import { isAlive } from '../repositories/common';
import type { FitnessDb } from './db';

/** 살아 있는 `IN_PROGRESS` 세션을 읽는다. 아니면 `SessionNotInProgressError` (T1 7.1절) */
export async function requireInProgress(db: FitnessDb, sessionId: UUID): Promise<WorkoutSession> {
  const session = await db.workoutSessions.get(sessionId);
  if (!isAlive(session) || session.status !== 'IN_PROGRESS') throw new SessionNotInProgressError();
  return session;
}

/** 세션의 살아 있는 세트 */
export function aliveSets(db: FitnessDb, sessionId: UUID): Promise<WorkoutSet[]> {
  return db.workoutSets.where('sessionId').equals(sessionId).filter(isAlive).toArray();
}

export function softDeleted<T extends { deletedAt: IsoDateTime | null; updatedAt: IsoDateTime }>(
  entity: T,
  at: IsoDateTime,
): T {
  return { ...entity, deletedAt: at, updatedAt: at };
}

/**
 * 세션의 살아 있는 세트와 `pending`(아직 저장하지 않은 세트)을 합쳐 블록(같은 `exerciseId`)마다
 * `setOrder`를, 블록 사이에 `exerciseOrder`를 0부터 연속으로 다시 매기고, 바뀐 세트와 `pending`을 저장한다.
 * 정렬은 현재 값 기준이라, 되살린 세트를 `원래 순서 - 0.5`로 넘기면 원래 자리에 들어가고 뒤 세트가 밀린다.
 * 저장한 세트를 돌려준다.
 */
export async function renumberSession(
  db: FitnessDb,
  sessionId: UUID,
  at: IsoDateTime,
  pending: readonly WorkoutSet[] = [],
): Promise<WorkoutSet[]> {
  const pendingIds = new Set(pending.map((set) => set.id));
  const stored = (await aliveSets(db, sessionId)).filter((set) => !pendingIds.has(set.id));

  const blocks = new Map<UUID, WorkoutSet[]>();
  for (const set of [...stored, ...pending]) {
    const block = blocks.get(set.exerciseId);
    if (block) block.push(set);
    else blocks.set(set.exerciseId, [set]);
  }
  const ordered = [...blocks.values()]
    .map((block) => block.sort((a, b) => a.setOrder - b.setOrder || compareIds(a.id, b.id)))
    .map((block) => ({ block, key: Math.min(...block.map((set) => set.exerciseOrder)) }))
    .sort((a, b) => a.key - b.key || compareIds(a.block[0]!.exerciseId, b.block[0]!.exerciseId));

  const written: WorkoutSet[] = [];
  ordered.forEach(({ block }, exerciseOrder) => {
    block.forEach((set, setOrder) => {
      if (pendingIds.has(set.id) || set.exerciseOrder !== exerciseOrder || set.setOrder !== setOrder) {
        written.push({ ...set, exerciseOrder, setOrder, updatedAt: at });
      }
    });
  });
  if (written.length > 0) await db.workoutSets.bulkPut(written);
  return written;
}

function compareIds(a: UUID, b: UUID): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
