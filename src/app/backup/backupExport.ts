// 내보내기 결과 토스트 (T9 2.1절, 4.2절, LC 4.4절). 실패 토스트는 버튼을 가진 화면이 띄운다.
import type { BackupExportOutcome } from '@/data/backupService';
import { notify } from '@/ui/components/common/notify';

export const BACKUP_EXPORT_TEXTS = {
  saved: '백업 파일을 저장했어요',
  cancelled: '내보내기를 취소했어요',
  selfCheckFailed: '일부 데이터가 규칙과 맞지 않아요. 이 파일은 가져오기가 실패할 수 있어요',
} as const;

export function notifyExportOutcome({ result, selfCheckPassed }: BackupExportOutcome): void {
  if (result === 'cancelled') {
    notify.info(BACKUP_EXPORT_TEXTS.cancelled);
    return;
  }
  notify.success(BACKUP_EXPORT_TEXTS.saved);
  // 백업이 우선이라 파일은 이미 저장했다. 경고만 따로 띄운다
  if (!selfCheckPassed) notify.error(BACKUP_EXPORT_TEXTS.selfCheckFailed);
}
