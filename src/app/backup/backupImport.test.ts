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

    finishImport(navigate);

    expect(navigate).toHaveBeenCalledWith('/', { replace: true });
    expect(success).toHaveBeenCalledWith(BACKUP_IMPORT_TEXTS.overwritten);
    expect(BACKUP_IMPORT_TEXTS.overwritten).toBe('백업 파일로 데이터를 바꿨어요');
  });
});
