// 체중·체성분 저장소 (T1 2.7절·8장, T8 2~3장)
import Dexie from 'dexie';
import { toLocalDate } from '../../domain/date';
import {
  BodyMeasurementNotFoundError,
  BodyMeasurementValidationError,
  DuplicateMeasuredOnError,
} from '../../domain/errors';
import { checkBodyMeasurementInput, type BodyMeasurementInput } from '../../domain/schemas';
import type { BodyMeasurement, LocalDate, UUID } from '../../domain/types';
import type {
  BodyMeasurementRepository,
  MeasuredOnRange,
  SaveBodyMeasurementOptions,
} from '../repositories/bodyMeasurementRepository';
import type { QueryOptions } from '../repositories/common';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';

export class DexieBodyMeasurementRepository implements BodyMeasurementRepository {
  private readonly db: FitnessDb;
  private readonly store: EntityStore<BodyMeasurement>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.store = new EntityStore(db.bodyMeasurements, deps);
  }

  list(range: MeasuredOnRange = {}): Promise<BodyMeasurement[]> {
    // IndexedDB는 null을 인덱싱하지 않으므로 deletedAt은 JS에서 거른다(T1 1.3절).
    return this.db.bodyMeasurements
      .where('measuredOn')
      .between(range.from ?? Dexie.minKey, range.to ?? Dexie.maxKey, true, true)
      .filter((m) => m.deletedAt === null)
      .toArray();
  }

  getById(id: UUID, options?: QueryOptions): Promise<BodyMeasurement | undefined> {
    return this.store.getById(id, options);
  }

  getByDate(measuredOn: LocalDate): Promise<BodyMeasurement | undefined> {
    return this.findAliveOn(measuredOn);
  }

  getLatest(): Promise<BodyMeasurement | undefined> {
    return this.db.bodyMeasurements
      .orderBy('measuredOn')
      .reverse()
      .filter((m) => m.deletedAt === null)
      .first();
  }

  async save(
    input: BodyMeasurementInput,
    options: SaveBodyMeasurementOptions = {},
  ): Promise<BodyMeasurement> {
    const fields = toFields(input);
    const issues = checkBodyMeasurementInput(fields, toLocalDate(this.store.clock.now()));
    if (issues.length > 0) throw new BodyMeasurementValidationError(issues[0].message, issues);

    // 날짜 중복은 같은 rw 트랜잭션 안에서 다시 검사한다(T8 3.1절).
    return this.db.transaction('rw', this.db.bodyMeasurements, async () => {
      const { id, overwrite = false } = options;
      const sameDay = await this.findAliveOn(fields.measuredOn, id);

      if (id !== undefined) {
        const current = await this.store.getById(id);
        if (!current) throw new BodyMeasurementNotFoundError();
        if (sameDay) throw new DuplicateMeasuredOnError(); // 수정은 합치지 않는다(V-4)
        return this.put(this.store.applyChanges(current, fields));
      }

      if (sameDay) {
        if (!overwrite) throw new DuplicateMeasuredOnError();
        // 덮어쓰기: 기존 레코드의 id·createdAt을 유지하고 모든 입력 필드를 바꾼다(T8 3.1절 "바꾸기").
        return this.put(this.store.applyChanges(sameDay, fields));
      }

      return this.store.create(fields);
    });
  }

  remove(id: UUID): Promise<BodyMeasurement | undefined> {
    return this.store.softDelete(id);
  }

  restore(id: UUID): Promise<BodyMeasurement> {
    return this.db.transaction('rw', this.db.bodyMeasurements, async () => {
      const current = await this.store.getById(id, { includeDeleted: true });
      if (!current) throw new BodyMeasurementNotFoundError();
      if (current.deletedAt === null) return current;
      if (await this.findAliveOn(current.measuredOn, id)) throw new DuplicateMeasuredOnError();
      return this.put({ ...current, deletedAt: null, updatedAt: this.store.now() });
    });
  }

  /** 그 날짜의 살아 있는 기록. `exceptId`(편집 중인 레코드)는 뺀다. */
  private findAliveOn(measuredOn: LocalDate, exceptId?: UUID): Promise<BodyMeasurement | undefined> {
    return this.db.bodyMeasurements
      .where('measuredOn')
      .equals(measuredOn)
      .filter((m) => m.deletedAt === null && m.id !== exceptId)
      .first();
  }

  private async put(entity: BodyMeasurement): Promise<BodyMeasurement> {
    await this.db.bodyMeasurements.put(entity);
    return entity;
  }
}

/**
 * 저장할 필드만 골라낸다. 체지방량 같은 다른 키가 섞여 들어와도 저장하지 않는다(T8 4.2절).
 * 메모는 앞뒤 공백을 지운다(T8 2.1절).
 */
function toFields(input: BodyMeasurementInput): BodyMeasurementInput {
  return {
    measuredOn: input.measuredOn,
    weightKg: input.weightKg,
    bodyFatPercent: input.bodyFatPercent,
    skeletalMuscleKg: input.skeletalMuscleKg,
    note: input.note.trim(),
  };
}
