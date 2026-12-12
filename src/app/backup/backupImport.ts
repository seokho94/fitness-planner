// 가져오기 마무리: 홈으로 replace 이동과 결과 토스트 (T9 3.7절). 오류 시트 문구는 domain/backup/importErrors.
import type { NavigateFunction } from 'react-router-dom';
import type { ImportResult } from '@/data/importService';
import { notify } from '@/ui/components/common/notify';

export const BACKUP_IMPORT_TEXTS = {
  overwritten: '백업 파일로 데이터를 바꿨어요',
} as const;

const count = (n: number) => n.toLocaleString('ko-KR');

/** 결과 토스트 문구 (T9 3.7절) */
export function importResultText(result: ImportResult): string {
  if (result.mode === 'overwrite') return BACKUP_IMPORT_TEXTS.overwritten;
  return `가져오기를 마쳤어요. 추가 ${count(result.added)}건, 갱신 ${count(result.updated)}건`;
}

/** `runtime.applyImport()`가 끝난 뒤 부른다. 뒤로 가기로 가져오기 시트에 돌아가지 않게 replace한다 */
export function finishImport(navigate: NavigateFunction, result: ImportResult): void {
  void navigate('/', { replace: true });
  notify.success(importResultText(result));
}
