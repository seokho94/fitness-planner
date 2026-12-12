// 내보내기 파일명 (T9 2.4절). 파일명 규칙은 이 파일 한 곳에 둔다.
import { format } from 'date-fns';

/** `exportedAt`을 사용자 로컬 시간대로 바꾼 `YYYYMMDD-HHmmss` */
function localStamp(exportedAt: Date): string {
  return format(exportedAt, 'yyyyMMdd-HHmmss');
}

/** 예: `fitness-planner-backup-20260924-211000.json` (KST, exportedAt 2026-09-24T12:10:00.000Z) */
export function backupFileName(exportedAt: Date): string {
  return `fitness-planner-backup-${localStamp(exportedAt)}.json`;
}

/** 예: `fitness-planner-sets-20260924-211000.csv`, `fitness-planner-body-20260924-211000.csv` */
export function csvFileName(target: 'sets' | 'body', exportedAt: Date): string {
  return `fitness-planner-${target}-${localStamp(exportedAt)}.csv`;
}
