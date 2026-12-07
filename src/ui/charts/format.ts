// 차트 축·툴팁·요약 문구 형식 (T7 7.3~7.4절). 모두 사용자 로컬 시간 기준이다.
import type { MuscleGroup } from '@/domain/enums';
import { parseLocalDate } from '@/domain/date';
import type { LocalDate } from '@/domain/types';

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'] as const;

const integerFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat('ko-KR', { notation: 'compact' });

/** 부위 표시 이름 (S2 3.5절) */
export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  CHEST: '가슴',
  BACK: '등',
  SHOULDERS: '어깨',
  BICEPS: '이두',
  TRICEPS: '삼두',
  FOREARMS: '전완',
  ABS: '복근',
  QUADRICEPS: '대퇴사두',
  HAMSTRINGS: '햄스트링',
  GLUTES: '둔근',
  CALVES: '종아리',
  FULL_BODY: '전신',
  CARDIO: '유산소',
};

const toDate = (value: Date | LocalDate | number): Date =>
  typeof value === 'string' ? parseLocalDate(value) : new Date(value);

// ---------- 숫자 ----------
/** `3,790` */
export const formatInteger = (value: number): string => integerFormat.format(value);

/** `116.7` (소수 1자리까지) */
export const formatDecimal = (value: number): string => decimalFormat.format(value);

/** 축 눈금 `3.8천`, `1.2만` */
export const formatCompact = (value: number): string => compactFormat.format(value);

/** `3,790 kg` */
export const formatKg = (value: number): string => `${formatDecimal(value)} kg`;

/** `mm:ss`, 60분 이상이면 `h:mm:ss` */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** 부위별 세트 수 `3세트 · 33회`, 횟수가 없으면(DURATION만) `2세트` */
export function formatMuscleSets({ sets, reps }: { sets: number; reps: number | null }): string {
  const setText = `${formatInteger(sets)}세트`;
  return reps === null ? setText : `${setText} · ${formatInteger(reps)}회`;
}

// ---------- 날짜 ----------
/** 축 눈금 `9/28` */
export function formatTickMonthDay(value: Date | LocalDate | number): string {
  const d = toDate(value);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 월 버킷 축 눈금 `9월`, 1월만 `26년 1월` */
export function formatTickMonth(value: Date | LocalDate | number): string {
  const d = toDate(value);
  const month = d.getMonth() + 1;
  return month === 1 ? `${String(d.getFullYear() % 100).padStart(2, '0')}년 1월` : `${month}월`;
}

/** `9월 28일`. withYear면 `2026년 9월 28일` */
export function formatMonthDay(value: Date | LocalDate | number, withYear = false): string {
  const d = toDate(value);
  const md = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return withYear ? `${d.getFullYear()}년 ${md}` : md;
}

/** `9월 30일 (수)` */
export function formatMonthDayWeekday(value: Date | LocalDate | number): string {
  const d = toDate(value);
  return `${formatMonthDay(d)} (${DAY_NAMES[d.getDay()]})`;
}

/** `2026년 9월` */
export function formatYearMonth(value: Date | LocalDate | number): string {
  const d = toDate(value);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
}

/** 버킷 툴팁 제목. 주 `9월 28일 ~ 10월 4일`, 월 `2026년 9월` */
export function formatBucketPeriod(
  start: LocalDate,
  endInclusive: LocalDate,
  unit: 'week' | 'month',
): string {
  return unit === 'month'
    ? formatYearMonth(start)
    : `${formatMonthDay(start)} ~ ${formatMonthDay(endInclusive)}`;
}

/** 요약용 기간 `7월 13일부터 10월 4일까지`. 해가 다르면 연도를 붙인다 */
export function formatRange(start: Date | LocalDate | number, end: Date | LocalDate | number): string {
  const s = toDate(start);
  const e = toDate(end);
  const withYear = s.getFullYear() !== e.getFullYear();
  return `${formatMonthDay(s, withYear)}부터 ${formatMonthDay(e, withYear)}까지`;
}
