import { useContext, useEffect, useEffectEvent } from 'react';
import type { ForegroundTask } from './foreground';
import { ForegroundContext } from './foregroundContext';

/**
 * 포그라운드 복귀 때 할 일을 등록한다(LC 6.2절). 마운트된 동안만 불린다.
 * 예: 휴식 타이머 재계산(S7), 오늘 날짜 재계산. 화면 코드는 플랫폼 이벤트를 직접 듣지 않는다(LC 6.1절).
 */
export function useForegroundTask(task: ForegroundTask): void {
  const lifecycle = useContext(ForegroundContext);
  const run = useEffectEvent(() => task());

  useEffect(() => {
    if (!lifecycle) return;
    return lifecycle.register(() => run());
  }, [lifecycle]);
}
