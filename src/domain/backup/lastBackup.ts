// 마지막 백업 시각 (T9 5.2절 표, 5.3절 백업 권장 경고). 기기별 정보라 백업 파일에 넣지 않는다.
import type { LocalPrefs } from '../platform/localPrefs';
import { IsoDateTimeSchema } from '../schemas/common';
import type { IsoDateTime } from '../types';

export const LAST_BACKUP_AT_KEY = 'fp.lastBackupAt';

/** 백업 권장 주기(일) */
export const BACKUP_REMIND_DAYS = 7;

/** 저장된 값이 없거나 형식이 틀리면 null */
export function readLastBackupAt(prefs: LocalPrefs): IsoDateTime | null {
  const value = prefs.get(LAST_BACKUP_AT_KEY);
  return value !== null && IsoDateTimeSchema.safeParse(value).success ? value : null;
}

/** JSON 내보내기 성공 때만 부른다. CSV 내보내기·가져오기는 갱신하지 않는다. */
export function recordLastBackupAt(prefs: LocalPrefs, at: Date): void {
  prefs.set(LAST_BACKUP_AT_KEY, at.toISOString());
}
