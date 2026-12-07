// Repository 공통 타입 (사전조사 4.3절, T1 1.1·1.3절)
import type { BaseEntity } from '../../domain/types';

/** Repository가 부여·관리하는 공통 필드 */
export type BaseEntityField = keyof BaseEntity;

/** 생성 입력. 공통 필드는 Repository가 채운다. */
export type NewEntity<T extends BaseEntity> = Omit<T, BaseEntityField>;

/** 수정 입력. 공통 필드는 바꿀 수 없다(삭제는 softDelete로만). */
export type EntityChanges<T extends BaseEntity> = Partial<NewEntity<T>>;

export interface QueryOptions {
  /** soft delete된 레코드도 돌려준다. 기본값 `false` (T1 1.3절) */
  includeDeleted?: boolean;
}

/** 살아 있는 레코드인지 (`deletedAt === null`) */
export function isAlive<T extends BaseEntity>(entity: T | undefined): entity is T {
  return entity !== undefined && entity.deletedAt === null;
}
