import type { BodyMeasurementInput } from '../../domain/schemas';
import type { BodyMeasurement, LocalDate, UUID } from '../../domain/types';
import type { QueryOptions } from './common';

/** 측정일 범위. 양 끝을 포함하며, 없는 쪽은 열려 있다. */
export interface MeasuredOnRange {
  from?: LocalDate;
  to?: LocalDate;
}

export interface SaveBodyMeasurementOptions {
  /** 수정할 레코드 id. 없으면 새 측정이다. */
  id?: UUID;
  /**
   * 새 측정에서 같은 날짜의 살아 있는 기록이 있으면 그 기록을 폼 값으로 바꾼다(T8 3.1절 "바꾸기").
   * `id`·`createdAt`은 유지하고 `updatedAt`만 갱신한다. 수정(`id` 있음)에는 쓰지 않는다.
   */
  overwrite?: boolean;
}

/** 체중·체성분 저장소 (T1 2.7절, T8 2~3장). 조회는 살아 있는 레코드만 돌려준다. */
export interface BodyMeasurementRepository {
  /** 범위 안의 살아 있는 기록, `measuredOn` 오름차순 (T8 5.1.2절) */
  list(range?: MeasuredOnRange): Promise<BodyMeasurement[]>;
  /** 기본은 살아 있는 레코드만. 없으면 `undefined` */
  getById(id: UUID, options?: QueryOptions): Promise<BodyMeasurement | undefined>;
  /** 그 날짜의 살아 있는 기록. 없으면 `undefined` (T8 3.1절 V-4 조회) */
  getByDate(measuredOn: LocalDate): Promise<BodyMeasurement | undefined>;
  /** `measuredOn`이 가장 최근인 살아 있는 기록 (홈 최근 체중, placeholder). 없으면 `undefined` */
  getLatest(): Promise<BodyMeasurement | undefined>;
  /**
   * 새 측정은 만들고, 수정·덮어쓰기는 기존 레코드를 바꾼다(T8 3.2절). 하나의 `rw` 트랜잭션에서 한다.
   * - 검증 규칙 위반: `BodyMeasurementValidationError`
   * - 같은 날짜의 살아 있는 다른 기록이 있음(덮어쓰기 아님): `DuplicateMeasuredOnError`
   * - 수정 대상이 없거나 삭제됨: `BodyMeasurementNotFoundError`
   */
  save(input: BodyMeasurementInput, options?: SaveBodyMeasurementOptions): Promise<BodyMeasurement>;
  /** soft delete. 레코드가 없으면 `undefined`, 이미 삭제됐으면 그대로 돌려준다(T8 5.3절). */
  remove(id: UUID): Promise<BodyMeasurement | undefined>;
  /**
   * 삭제 실행 취소: `deletedAt`을 비우고 `updatedAt`을 갱신한다(T8 5.3절). 살아 있으면 그대로 돌려준다.
   * - 그 사이 같은 날짜에 살아 있는 기록이 생겼으면 되살리지 않고 `DuplicateMeasuredOnError`(T8 3.1절)
   * - 레코드가 없으면 `BodyMeasurementNotFoundError`
   */
  restore(id: UUID): Promise<BodyMeasurement>;
}
