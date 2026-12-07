// DurationInput 표시·직접 입력 규칙 (IA 3.1.1절, 5.3절)
import { formatTimer } from '@/domain/format';

/** 입력칸 표시: `mm:ss`, 60분 이상 `h:mm:ss`. 빈 칸은 빈 문자열(엔 대시를 넣지 않는다) */
export function formatDurationInput(totalSec: number | null): string {
  return totalSec === null ? '' : formatTimer(totalSec);
}

/**
 * 직접 입력을 초로 바꾼다.
 * - 초 정수: `90` → 90
 * - `m:ss`: `1:30` → 90. 초 자리가 60 이상이면 분으로 올린다(`0:90` → 90)
 * - `h:mm:ss`: 표시 형식을 그대로 다시 받는다(`1:05:12` → 3912)
 * 빈 칸은 null, 형식이 틀리면 NaN.
 */
export function parseDurationInput(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const hms = /^(\d+):(\d+):(\d+)$/.exec(trimmed);
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  const ms = /^(\d+):(\d+)$/.exec(trimmed);
  if (ms) return Number(ms[1]) * 60 + Number(ms[2]);
  return Number.NaN;
}
