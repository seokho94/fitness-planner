import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestClock, TEST_NOW, type TestClock } from '../../test/clock';
import { createTestDb } from '../../test/db';
import type { Routine } from '../../domain/types';
import type { FitnessDb } from './db';
import { EntityStore } from './entityStore';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const LATER = '2026-10-07T09:05:00.000Z';

describe('EntityStore (Repository 공통 규칙)', () => {
  let db: FitnessDb;
  let clock: TestClock;
  let store: EntityStore<Routine>;

  beforeEach(() => {
    db = createTestDb();
    clock = createTestClock();
    store = new EntityStore(db.routines, { clock });
  });

  afterEach(() => {
    db.close();
  });

  it('생성 시 UUID v7과 createdAt·updatedAt을 부여하고 deletedAt은 null이다', async () => {
    const routine = await store.create({ name: '상체', note: '' });

    expect(routine.id).toMatch(UUID_V7);
    expect(routine).toMatchObject({
      name: '상체',
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
      deletedAt: null,
    });
    expect(await db.routines.get(routine.id)).toEqual(routine);
  });

  it('고정 id로 만들 수 있다', async () => {
    const id = '0192a000-0000-7000-8000-000000000001';
    const routine = await store.create({ name: '하체', note: '' }, id);

    expect(routine.id).toBe(id);
  });

  it('수정하면 updatedAt만 갱신되고 id·createdAt은 그대로다', async () => {
    const routine = await store.create({ name: '상체', note: '' });
    clock.set(LATER);

    const updated = await store.update(routine.id, { name: '상체 A' });

    expect(updated).toEqual({ ...routine, name: '상체 A', updatedAt: LATER });
    expect(await db.routines.get(routine.id)).toEqual(updated);
  });

  it('없는 레코드를 수정하면 undefined다', async () => {
    const missingId = '0192a000-0000-7000-8000-0000000000ff';

    expect(await store.update(missingId, { name: 'x' })).toBeUndefined();
  });

  it('soft delete한 레코드는 기본 조회에서 빠지고 updatedAt이 갱신된다', async () => {
    const kept = await store.create({ name: '상체', note: '' });
    const removed = await store.create({ name: '하체', note: '' });
    clock.set(LATER);

    const deleted = await store.softDelete(removed.id);

    expect(deleted).toEqual({ ...removed, deletedAt: LATER, updatedAt: LATER });
    expect(deleted!.createdAt).toBe(TEST_NOW);

    // 기본 조회는 삭제 제외
    expect(await store.list()).toEqual([kept]);
    expect(await store.getById(removed.id)).toBeUndefined();
    expect(await store.getById(kept.id)).toEqual(kept);

    // 물리 삭제하지 않는다
    expect(await store.getById(removed.id, { includeDeleted: true })).toEqual(deleted);
    expect(await store.list({ includeDeleted: true })).toHaveLength(2);
    expect(await db.routines.count()).toBe(2);
  });

  it('연쇄 삭제용으로 deletedAt 값을 넘길 수 있다', async () => {
    const routine = await store.create({ name: '상체', note: '' });
    const at = '2026-10-07T10:00:00.000Z';

    const deleted = await store.softDelete(routine.id, at);

    expect(deleted).toMatchObject({ deletedAt: at, updatedAt: at });
  });

  it('이미 삭제된 레코드를 다시 삭제해도 처음 삭제 시각을 유지한다', async () => {
    const routine = await store.create({ name: '상체', note: '' });
    clock.set(LATER);
    const first = await store.softDelete(routine.id);
    clock.advance(60_000);

    expect(await store.softDelete(routine.id)).toEqual(first);
  });
});
