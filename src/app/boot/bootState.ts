// 부트 상태 머신 (LC 2.4절)
import type { BootEvent, BootWarning, FatalReason } from '../bootstrap';

export type BootPhase =
  | 'opening'
  | 'upgrading'
  | 'blocked'
  | 'initializing'
  | 'storageWarning'
  | 'ready'
  | 'fatal'
  | 'outdated';

export interface BootState {
  phase: BootPhase;
  /** phase가 'fatal'일 때 원인 */
  reason: FatalReason | null;
  warnings: BootWarning[];
  /** 다시 시도할 때마다 1씩 오른다. 부트를 다시 실행하는 신호다 */
  attempt: number;
}

export type BootAction =
  | BootEvent
  /** 장애 화면 `다시 시도`: Fatal → Opening */
  | { type: 'retry' }
  /** 화면 E `계속 사용`: StorageWarning → Ready */
  | { type: 'continue' };

export const initialBootState: BootState = {
  phase: 'opening',
  reason: null,
  warnings: [],
  attempt: 0,
};

/** 2.4절에 없는 전이는 무시한다(현재 상태를 그대로 돌려준다). */
export function bootReducer(state: BootState, action: BootAction): BootState {
  const { phase } = state;
  switch (action.type) {
    case 'upgrading':
    case 'unblocked':
      return phase === 'opening' || phase === 'blocked' ? { ...state, phase: 'upgrading' } : state;
    case 'blocked':
      return phase === 'opening' || phase === 'upgrading' ? { ...state, phase: 'blocked' } : state;
    case 'initializing':
      return phase === 'opening' || phase === 'upgrading' || phase === 'blocked'
        ? { ...state, phase: 'initializing' }
        : state;
    case 'ready': {
      if (phase !== 'initializing') return state;
      // 화면 E는 부트당 한 번이다. ready는 부트마다 한 번만 오고 경고는 중복이 없다(LC 2.3절).
      const next = action.warnings.includes('STORAGE_FULL') ? 'storageWarning' : 'ready';
      return { ...state, phase: next, warnings: action.warnings };
    }
    case 'continue':
      return phase === 'storageWarning' ? { ...state, phase: 'ready' } : state;
    case 'fatal':
      // 사용 중 복귀 때 다시 열기에 실패해도 화면 B로 간다(LC 6.2절 1번)
      return phase === 'outdated' || phase === 'fatal'
        ? state
        : { ...state, phase: 'fatal', reason: action.reason };
    case 'retry':
      return phase === 'fatal'
        ? { phase: 'opening', reason: null, warnings: [], attempt: state.attempt + 1 }
        : state;
    case 'outdated':
      return { ...state, phase: 'outdated', reason: null };
  }
}
