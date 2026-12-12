import { describe, expect, it } from 'vitest';
import { bootReducer, initialBootState, type BootAction, type BootState } from './bootState';

function run(actions: BootAction[], from: BootState = initialBootState): BootState {
  return actions.reduce(bootReducer, from);
}

describe('bootReducer (LC 2.4절)', () => {
  it('Opening → Initializing → Ready', () => {
    expect(run([{ type: 'initializing' }, { type: 'ready', warnings: [] }]).phase).toBe('ready');
  });

  it('Opening → Upgrading → Blocked → Upgrading → Initializing', () => {
    const phases = [
      { type: 'upgrading' },
      { type: 'blocked' },
      { type: 'unblocked' },
      { type: 'initializing' },
    ].map((_, i, all) => run(all.slice(0, i + 1) as BootAction[]).phase);
    expect(phases).toEqual(['upgrading', 'blocked', 'upgrading', 'initializing']);
  });

  it('STORAGE_FULL이 있으면 StorageWarning, 계속 사용 → Ready', () => {
    const warned = run([
      { type: 'initializing' },
      { type: 'ready', warnings: ['STORAGE_FULL', 'SETTINGS_FALLBACK'] },
    ]);
    expect(warned.phase).toBe('storageWarning');
    expect(run([{ type: 'continue' }], warned).phase).toBe('ready');
  });

  it('Fatal → 다시 시도 → Opening, attempt가 오른다', () => {
    const fatal = run([{ type: 'fatal', reason: 'OPEN_FAILED' }]);
    expect(fatal).toMatchObject({ phase: 'fatal', reason: 'OPEN_FAILED' });
    expect(run([{ type: 'retry' }], fatal)).toEqual({
      phase: 'opening',
      reason: null,
      warnings: [],
      attempt: 1,
    });
  });

  it('Ready → Outdated, Outdated에서는 나가지 않는다', () => {
    const outdated = run([
      { type: 'initializing' },
      { type: 'ready', warnings: [] },
      { type: 'outdated' },
    ]);
    expect(outdated.phase).toBe('outdated');
    expect(run([{ type: 'fatal', reason: 'OPEN_FAILED' }, { type: 'retry' }], outdated).phase).toBe(
      'outdated',
    );
  });

  it('정의되지 않은 전이는 무시한다', () => {
    expect(run([{ type: 'ready', warnings: [] }]).phase).toBe('opening');
    expect(run([{ type: 'continue' }]).phase).toBe('opening');
    expect(run([{ type: 'retry' }])).toBe(initialBootState);
  });
});
