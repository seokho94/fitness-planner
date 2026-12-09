// 가져오기 마무리: 홈으로 replace 이동과 결과 토스트 (T9 3.7절). 오류 시트 문구는 domain/backup/importErrors.
import type { NavigateFunction } from 'react-router-dom';
import { notify } from '@/ui/components/common/notify';

export const BACKUP_IMPORT_TEXTS = {
  overwritten: '백업 파일로 데이터를 바꿨어요',
} as const;

/** `runtime.applyImport()`가 끝난 뒤 부른다. 뒤로 가기로 가져오기 시트에 돌아가지 않게 replace한다 */
export function finishImport(navigate: NavigateFunction): void {
  void navigate('/', { replace: true });
  notify.success(BACKUP_IMPORT_TEXTS.overwritten);
}
