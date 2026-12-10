// 이전 기록 지난 열 표시 (T6 4.5.3절, IA 5.1·5.3절). 화면 없이 테스트한다.
import type { TrackingType } from '@/domain/enums';
import { EMPTY_VALUE, formatReps, formatTimer, formatWeight } from '@/domain/format';
import type { SetValues } from './setValues';

export interface PreviousCell {
  /** 지난 열 글자: `60×10`(열 머리가 kg·회), `12회`, `01:30`, 없으면 `–` */
  text: string;
  /** 단위를 풀어 읽는 접근성 이름: `지난 기록 60킬로그램 10회` */
  label: string;
}

const NONE: PreviousCell = { text: EMPTY_VALUE, label: '지난 기록 없음' };

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** `1분 30초`, `45초`, `1시간 5분` */
function spokenDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const parts: string[] = [];
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) parts.push(`${h}시간`);
  if (m > 0) parts.push(`${m}분`);
  if (s > 0 || parts.length === 0) parts.push(`${s}초`);
  return parts.join(' ');
}

/** 같은 순번의 이전 세트를 지난 열 글자로 바꾼다. 이전 세트가 없거나 필수 값이 비었으면 `–` */
export function previousCell(
  previous: SetValues | undefined,
  trackingType: TrackingType,
): PreviousCell {
  if (!previous) return NONE;
  const { weight, reps, durationSec } = previous;
  switch (trackingType) {
    case 'WEIGHT_REPS': {
      if (!isNumber(weight) || !isNumber(reps)) return NONE;
      const kg = formatWeight(weight);
      const count = formatReps(reps);
      return {
        text: `${kg.replace(/ kg$/, '')}×${count.replace(/회$/, '')}`,
        label: `지난 기록 ${kg.replace(/ kg$/, '킬로그램')} ${count}`,
      };
    }
    case 'REPS_ONLY': {
      if (!isNumber(reps)) return NONE;
      const count = formatReps(reps);
      return { text: count, label: `지난 기록 ${count}` };
    }
    case 'DURATION': {
      if (!isNumber(durationSec)) return NONE;
      return { text: formatTimer(durationSec), label: `지난 기록 ${spokenDuration(durationSec)}` };
    }
  }
}
