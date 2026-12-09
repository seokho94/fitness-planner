import { afterEach, describe, expect, it, vi } from 'vitest';
import { notify } from '@/ui/components/common/notify';
import { BACKUP_IMPORT_TEXTS, finishImport } from './backupImport';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('finishImport (T9 3.7절)', () => {
  it('AC-IO02-1: 홈으로 replace 이동하고 완료 토스트를 띄운다', () => {
    const success = vi.spyOn(notify, 'success').mockReturnValue('toast');
    const navigate = vi.fn();

    finishImport(navigate, { mode: 'overwrite' });

    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
    expect(success).toHaveBeenCalledWith(BACKUP_IMPORT_TEXTS.overwritten);
    expect(BACKUP_IMPORT_TEXTS.overwritten).toBe('백업 파일로 데이터를 바꿨어요');
  });

  it('병합은 추가·갱신 건수를 토스트에 넣는다', () => {
    const success = vi.spyOn(notify, 'success').mockReturnValue('toast');

    finishImport(vi.fn(), { mode: 'merge', added: 1234, updated: 0 });

    expect(success).toHaveBeenCalledWith('가져오기를 마쳤어요. 추가 1,234건, 갱신 0건');
  });
});
