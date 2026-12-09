import { useEffect } from 'react';
import { registerConflictHandler } from './conflictRegistry';
import { useSessionConflict } from './useSessionConflict';

/** 화면을 떠난 뒤에도 충돌 다이얼로그(IA 5.7절)를 띄울 자리. `AppLayout`에 한 번 둔다 */
export function SessionConflictHost() {
  const { handleConflict, conflictDialog } = useSessionConflict();
  useEffect(() => registerConflictHandler(handleConflict), [handleConflict]);
  return conflictDialog;
}
