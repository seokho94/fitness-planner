// Repository 공통 규칙 구현 (사전조사 4.3절, T1 1.1·1.3절)
// - 생성 시 UUID v7과 createdAt·updatedAt 부여
// - 쓰기(soft delete 포함)마다 updatedAt 갱신
// - 삭제는 deletedAt 설정 (물리 삭제 없음)
// - 기본 조회는 삭제 제외
import type { Table } from 'dexie';
import { nowIso, systemClock, type Clock } from '../../domain/clock';
import { newId } from '../../domain/id';
import type { BaseEntity, IsoDateTime, UUID } from '../../domain/types';
import {
  isAlive,
  type EntityChanges,
  type NewEntity,
  type QueryOptions,
} from '../repositories/common';

export interface RepositoryDeps {
  clock?: Clock;
  /** 새 id 생성기. 기본값은 UUID v7 */
  generateId?: () => UUID;
}

export class EntityStore<T extends BaseEntity> {
  readonly table: Table<T, UUID>;
  readonly clock: Clock;
  private readonly generateId: () => UUID;

  constructor(table: Table<T, UUID>, deps: RepositoryDeps = {}) {
    this.table = table;
    this.clock = deps.clock ?? systemClock;
    this.generateId = deps.generateId ?? newId;
  }

  now(): IsoDateTime {
    return nowIso(this.clock);
  }

  /** 공통 필드를 채운 새 레코드. 저장하지 않는다. 고정 id(기본 운동·Settings)는 `id`로 넘긴다. */
  build(fields: NewEntity<T>, id: UUID = this.generateId()): T {
    const now = this.now();
    // Omit<T, 공통 필드> + 공통 필드 = T 이지만 제네릭이라 TS가 추론하지 못한다.
    return { ...fields, id, createdAt: now, updatedAt: now, deletedAt: null } as unknown as T;
  }

  /** 새 레코드를 만들어 저장한다. 같은 id가 있으면 Dexie `ConstraintError`로 실패한다. */
  async create(fields: NewEntity<T>, id?: UUID): Promise<T> {
    const entity = this.build(fields, id);
    await this.table.add(entity);
    return entity;
  }

  /** 기본은 살아 있는 레코드만 돌려준다. */
  async getById(id: UUID, options: QueryOptions = {}): Promise<T | undefined> {
    const entity = await this.table.get(id);
    if (options.includeDeleted) return entity;
    return isAlive(entity) ? entity : undefined;
  }

  /** 기본은 살아 있는 레코드만 돌려준다. IndexedDB는 null을 인덱싱하지 않으므로 JS에서 거른다(T1 1.3절). */
  async list(options: QueryOptions = {}): Promise<T[]> {
    if (options.includeDeleted) return this.table.toArray();
    return this.table.filter((entity) => entity.deletedAt === null).toArray();
  }

  /** 필드를 바꾸고 updatedAt을 갱신한다. 레코드가 없으면 `undefined`. 삭제된 레코드도 바꿀 수 있다. */
  async update(id: UUID, changes: EntityChanges<T>): Promise<T | undefined> {
    return this.table.db.transaction('rw', this.table, async () => {
      const current = await this.table.get(id);
      if (!current) return undefined;
      const next = this.applyChanges(current, changes);
      await this.table.put(next);
      return next;
    });
  }

  /**
   * deletedAt·updatedAt을 지금 시각으로 바꾼다. 레코드가 없으면 `undefined`, 이미 삭제됐으면 그대로 돌려준다.
   * 연쇄 삭제는 같은 deletedAt 값을 쓰도록 `at`을 넘긴다(T1 1.3절).
   */
  async softDelete(id: UUID, at: IsoDateTime = this.now()): Promise<T | undefined> {
    return this.table.db.transaction('rw', this.table, async () => {
      const current = await this.table.get(id);
      if (!current || current.deletedAt !== null) return current;
      const next: T = { ...current, deletedAt: at, updatedAt: at };
      await this.table.put(next);
      return next;
    });
  }

  /** 공통 필드는 바꾸지 않고 updatedAt만 갱신한 새 레코드. 저장하지 않는다. */
  applyChanges(current: T, changes: EntityChanges<T>): T {
    return {
      ...current,
      ...changes,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: this.now(),
      deletedAt: current.deletedAt,
    };
  }
}
