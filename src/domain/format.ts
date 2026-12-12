// 표시 형식 (IA 5.1~5.3절). 반올림은 여기서만 한다(T1 1.2절, I-14).
// 화면에서 직접 `toFixed`를 쓰지 않고 이 함수들을 쓴다.
import { differenceInCalendarDays, format, getYear } from 'date-fns';
import { ko } from 'date-fns/locale';
import { parseLocalDate } from './date';
import type { IsoDateTime, LocalDate } from './types';

/** 값 없음 (엔 대시) */
export const EMPTY_VALUE = '–';

type Num = number | null | undefined;

const isEmpty = (value: Num): value is null | undefined =>
  value === null || value === undefined || Number.isNaN(value);

const numberFormat = (options: Intl.NumberFormatOptions) => new Intl.NumberFormat('ko-KR', options);

// IA 5.1절 항목별 숫자 형식
const WEIGHT = numberFormat({ maximumFractionDigits: 2 });
const VOLUME = numberFormat({ maximumFractionDigits: 0 });
const ONE_DECIMAL = numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
const RPE = numberFormat({ maximumFractionDigits: 1 });
const COUNT = numberFormat({ maximumFractionDigits: 0 });

/** 증감에 쓰는 지표 형식 */
export type DeltaKind = 'weight' | 'volume' | 'oneRepMax' | 'body' | 'bodyFatPercent' | 'count';

const DELTA_FORMATS: Record<DeltaKind, { options: Intl.NumberFormatOptions; unit: string }> = {
  weight: { options: { maximumFractionDigits: 2 }, unit: ' kg' },
  volume: { options: { maximumFractionDigits: 0 }, unit: ' kg' },
  oneRepMax: { options: { minimumFractionDigits: 1, maximumFractionDigits: 1 }, unit: ' kg' },
  body: { options: { minimumFractionDigits: 1, maximumFractionDigits: 1 }, unit: ' kg' },
  bodyFatPercent: { options: { minimumFractionDigits: 1, maximumFractionDigits: 1 }, unit: '%' },
  count: { options: { maximumFractionDigits: 0 }, unit: '' },
};

/** 중량: 소수점 최대 2자리, 끝의 0 제거 (`61.25 kg`, `60 kg`) */
export function formatWeight(kg: Num): string {
  return isEmpty(kg) ? EMPTY_VALUE : `${WEIGHT.format(kg)} kg`;
}

/** 세트 요약: `60 kg × 8회` */
export function formatSetSummary(kg: Num, reps: Num): string {
  return `${formatWeight(kg)} × ${formatReps(reps)}`;
}

/** 볼륨: 정수 반올림, 천 단위 쉼표 (`1,080 kg`) */
export function formatVolume(kg: Num): string {
  return isEmpty(kg) ? EMPTY_VALUE : `${VOLUME.format(kg)} kg`;
}

/** 추정 1RM: 소수점 1자리 반올림 (`116.7 kg`, `100.0 kg`) */
export function formatOneRepMax(kg: Num): string {
  return isEmpty(kg) ? EMPTY_VALUE : `${ONE_DECIMAL.format(kg)} kg`;
}

/** 체중·골격근량·체지방량: 소수점 1자리 고정 (`72.0 kg`, `13.9 kg`) */
export function formatBodyKg(kg: Num): string {
  return isEmpty(kg) ? EMPTY_VALUE : `${ONE_DECIMAL.format(kg)} kg`;
}

/** 체지방률: 소수점 1자리 고정, `%`는 붙여 쓴다 (`18.5%`) */
export function formatBodyFatPercent(percent: Num): string {
  return isEmpty(percent) ? EMPTY_VALUE : `${ONE_DECIMAL.format(percent)}%`;
}

/** RPE: 소수점 최대 1자리 (`RPE 8.5`) */
export function formatRpe(rpe: Num): string {
  return isEmpty(rpe) ? EMPTY_VALUE : `RPE ${RPE.format(rpe)}`;
}

/** 횟수: 정수, 1,000 이상 쉼표 (`8회`, `1,024회`) */
export function formatReps(reps: Num): string {
  return isEmpty(reps) ? EMPTY_VALUE : `${COUNT.format(reps)}회`;
}

/** 세트 수 (`18세트`) */
export function formatSetCount(count: Num): string {
  return isEmpty(count) ? EMPTY_VALUE : `${COUNT.format(count)}세트`;
}

/**
 * 증감: 부호를 항상 붙이고 자릿수·쉼표는 원래 지표의 형식을 따른다.
 * (`+1.2 kg`, `-0.4 kg`, `0.0 kg`, `+1,340 kg`). 반올림해 0이 되면 부호를 붙이지 않는다.
 */
export function formatDelta(value: Num, kind: DeltaKind): string {
  if (isEmpty(value)) return EMPTY_VALUE;
  const { options, unit } = DELTA_FORMATS[kind];
  const text = numberFormat({ ...options, signDisplay: 'exceptZero' }).format(value);
  return `${text}${unit}`;
}

// ---------------------------------------------------------------------------
// 날짜 (IA 5.2절). date-fns + ko 로캘, 사용자 로컬 시간대 기준.

type DateInput = Date | LocalDate | IsoDateTime;

/** `YYYY-MM-DD`는 로컬 자정, ISO 시점은 그 시각으로 바꾼다. */
function toDate(value: DateInput): Date {
  if (value instanceof Date) return value;
  return value.length === 10 ? parseLocalDate(value) : new Date(value);
}

/** 기본 형식: 올해면 `9월 29일 (화)`, 다른 해면 `2025년 12월 30일 (화)` */
export function formatDate(value: DateInput, now: Date = new Date()): string {
  const date = toDate(value);
  const pattern = getYear(date) === getYear(now) ? 'M월 d일 (E)' : 'yyyy년 M월 d일 (E)';
  return format(date, pattern, { locale: ko });
}

/** 요일 없는 날짜(홈 최근 체중 `72.4 kg (10월 1일)`, T5 6.3.1절): 올해면 `10월 1일`, 다른 해면 `2025년 12월 30일` */
export function formatMonthDay(value: DateInput, now: Date = new Date()): string {
  const date = toDate(value);
  return format(date, getYear(date) === getYear(now) ? 'M월 d일' : 'yyyy년 M월 d일');
}

/** 목록의 최근 날짜: 오늘·어제는 상대 표기, 그 외 기본 형식 */
export function formatRecentDate(value: DateInput, now: Date = new Date()): string {
  const date = toDate(value);
  const diff = differenceInCalendarDays(now, date);
  if (diff === 0) return '오늘';
  if (diff === 1) return '어제';
  return formatDate(date, now);
}

/** 좁은 공간(차트 축, 캘린더 보조): `10/1` */
export function formatShortDate(value: DateInput): string {
  return format(toDate(value), 'M/d');
}

/** 월 제목: `2026년 10월` */
export function formatMonthTitle(value: DateInput): string {
  return format(toDate(value), 'yyyy년 M월');
}

/**
 * 기간: `9월 28일 ~ 10월 4일`. 시작과 끝이 같은 해면 끝의 연도를 생략하고,
 * 그 해가 올해가 아니면 시작에만 연도를 붙인다.
 */
export function formatDateRange(start: DateInput, end: DateInput, now: Date = new Date()): string {
  const s = toDate(start);
  const e = toDate(end);
  const sameYear = getYear(s) === getYear(e);
  const startPattern = sameYear && getYear(s) === getYear(now) ? 'M월 d일' : 'yyyy년 M월 d일';
  const endPattern = sameYear ? 'M월 d일' : 'yyyy년 M월 d일';
  return `${format(s, startPattern)} ~ ${format(e, endPattern)}`;
}

/** 시각: 24시간 `19:30` */
export function formatTime(value: DateInput): string {
  return format(toDate(value), 'HH:mm');
}

// ---------------------------------------------------------------------------
// 지속 시간 (IA 5.3절)

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * 타이머·경과 시간·시간 기록 세트: `mm:ss`, 60분 이상이면 `h:mm:ss`.
 * 초 미만은 버린다.
 */
export function formatTimer(totalSec: Num): string {
  if (isEmpty(totalSec)) return EMPTY_VALUE;
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}

/**
 * 세션 요약·히스토리의 총 시간: `N시간 M분`, 1시간 미만 `M분`, 1분 미만 `1분 미만`.
 * 남는 초는 분 단위로 내림한다(52분 30초 → `52분`).
 */
export function formatDuration(totalSec: Num): string {
  if (isEmpty(totalSec)) return EMPTY_VALUE;
  const totalMin = Math.floor(Math.max(0, totalSec) / 60);
  if (totalMin < 1) return '1분 미만';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}시간 ${m}분` : `${m}분`;
}
