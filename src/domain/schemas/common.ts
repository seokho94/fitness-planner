// 공통 Zod 스키마 조각 (T1 1장)
import { z } from 'zod';
import type { NumberRange } from '../constants';
import {
  EQUIPMENTS,
  MUSCLE_GROUPS,
  SESSION_STATUSES,
  SET_TYPES,
  TRACKING_TYPES,
  WEIGHT_UNITS,
} from '../enums';

/** RFC 9562 UUID, 소문자 (T1 1.1절) */
export const UuidSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    'id 형식이 올바르지 않아요',
  );

/** UTC ISO 8601 `YYYY-MM-DDTHH:mm:ss.sssZ` (T1 1.2절) */
export const IsoDateTimeSchema = z.iso.datetime({ precision: 3 });

/** 로컬 날짜 `YYYY-MM-DD` (T1 1.2절) */
export const LocalDateSchema = z.iso.date();

export const MuscleGroupSchema = z.enum(MUSCLE_GROUPS);
export const EquipmentSchema = z.enum(EQUIPMENTS);
export const TrackingTypeSchema = z.enum(TRACKING_TYPES);
export const SessionStatusSchema = z.enum(SESSION_STATUSES);
export const SetTypeSchema = z.enum(SET_TYPES);
export const WeightUnitSchema = z.enum(WEIGHT_UNITS);

/** 소수 자릿수가 digits 이하인지 확인한다. 반올림하지 않고 검사만 한다(T1 1.2절). */
export function hasMaxDecimals(value: number, digits: number): boolean {
  const scaled = value * 10 ** digits;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/** 범위 안의 정수 */
export function intInRange(range: NumberRange) {
  return z.number().int().min(range.min).max(range.max);
}

/** 범위 안의 수, 소수 digits자리까지 */
export function decimalInRange(range: NumberRange, digits: number) {
  return z
    .number()
    .min(range.min)
    .max(range.max)
    .refine((v) => hasMaxDecimals(v, digits), `소수 ${digits}자리까지만 입력할 수 있어요`);
}

/** 앞뒤 공백을 지운 뒤 길이를 검사하는 문자열 (T1 1.2절) */
export function trimmedText(range: NumberRange) {
  return z.string().trim().min(range.min).max(range.max);
}

/** 공통 필드 (T1 1.1절) */
export const baseEntityShape = {
  id: UuidSchema,
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  deletedAt: IsoDateTimeSchema.nullable(),
};

/** `updatedAt >= createdAt` (T1 1.1절). 같은 형식의 UTC 문자열이므로 문자열 비교로 충분하다. */
export function checkBaseEntity(
  entity: { createdAt: string; updatedAt: string },
  ctx: z.RefinementCtx,
): void {
  if (entity.updatedAt < entity.createdAt) {
    ctx.addIssue({
      code: 'custom',
      path: ['updatedAt'],
      message: '수정 시각이 생성 시각보다 빨라요',
    });
  }
}
