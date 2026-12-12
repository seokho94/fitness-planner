import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { DuplicateExerciseNameError } from '@/domain/errors';
import { notify } from './notify';
import {
  OPEN_SETTINGS_LABEL,
  SAVE_FAILURE_MESSAGES,
  classifySaveError,
  isQuotaExceededError,
  notifySaveFailure,
  runSave,
} from './saveFailure';

let errorToast: MockInstance<typeof notify.error>;

beforeEach(() => {
  errorToast = vi.spyOn(notify, 'error').mockReturnValue('toast-id');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isQuotaExceededError', () => {
  it('DOMException QuotaExceededError를 찾는다', () => {
    expect(isQuotaExceededError(new DOMException('full', 'QuotaExceededError'))).toBe(true);
  });

  it('Dexie가 inner·cause로 감싼 용량 오류도 찾는다', () => {
    const inner = new DOMException('full', 'QuotaExceededError');
    const dexieLike = Object.assign(new Error('AbortError'), { name: 'AbortError', inner });
    const withCause = new Error('저장 실패', { cause: dexieLike });

    expect(isQuotaExceededError(dexieLike)).toBe(true);
    expect(isQuotaExceededError(withCause)).toBe(true);
    expect(isQuotaExceededError({ name: 'QuotaExceededError' })).toBe(true);
  });

  it('다른 오류는 아니다', () => {
    expect(isQuotaExceededError(new Error('x'))).toBe(false);
    expect(isQuotaExceededError(new DOMException('x', 'AbortError'))).toBe(false);
    expect(isQuotaExceededError(null)).toBe(false);
    expect(isQuotaExceededError('QuotaExceededError')).toBe(false);
  });
});

describe('classifySaveError', () => {
  it('용량 / 도메인 / 그 밖으로 나눈다', () => {
    expect(classifySaveError(new DOMException('full', 'QuotaExceededError'))).toBe('quota');
    expect(classifySaveError(new DuplicateExerciseNameError())).toBe('domain');
    expect(classifySaveError(new TypeError('boom'))).toBe('unknown');
  });
});

describe('notifySaveFailure (IA 5.5절)', () => {
  it('일반 실패는 "저장하지 못했어요" + 다시 시도', () => {
    const onRetry = vi.fn();
    notifySaveFailure(new Error('TransactionInactiveError'), { onRetry });

    expect(errorToast).toHaveBeenCalledWith(SAVE_FAILURE_MESSAGES.generic, {
      action: { label: '다시 시도', onClick: onRetry },
    });
    expect(console.error).toHaveBeenCalled();
  });

  it('용량 부족은 전용 문구 + 설정으로', () => {
    const onOpenSettings = vi.fn();
    notifySaveFailure(new DOMException('full', 'QuotaExceededError'), { onOpenSettings });

    expect(errorToast).toHaveBeenCalledWith(
      '저장 공간이 부족해요. 데이터를 내보낸 뒤 공간을 확보해 주세요',
      { action: { label: OPEN_SETTINGS_LABEL, onClick: onOpenSettings } },
    );
  });

  it('도메인 오류는 그 문구를 보이고 다시 시도를 두지 않는다', () => {
    notifySaveFailure(new DuplicateExerciseNameError(), { onRetry: vi.fn() });

    expect(errorToast).toHaveBeenCalledWith('같은 이름의 운동이 이미 있어요.');
  });

  it('기술 정보(예외 메시지)는 토스트에 넣지 않는다', () => {
    notifySaveFailure(new Error('IDBDatabase: transaction aborted'));

    expect(errorToast).toHaveBeenCalledWith(SAVE_FAILURE_MESSAGES.generic, { action: undefined });
  });
});

describe('runSave', () => {
  it('성공하면 값을 돌려주고 토스트를 띄우지 않는다', async () => {
    await expect(runSave(async () => 42)).resolves.toEqual({ ok: true, value: 42 });
    expect(errorToast).not.toHaveBeenCalled();
  });

  it('실패하면 예외를 던지지 않고 종류를 돌려준다', async () => {
    const result = await runSave(async () => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    expect(result).toEqual({ ok: false, kind: 'quota' });
    expect(errorToast).toHaveBeenCalledTimes(1);
  });
});
