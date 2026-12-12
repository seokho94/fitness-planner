import { createContext } from 'react';
import type { ForegroundLifecycle } from './foreground';

/** App이 부트 런타임의 복귀 처리를 내려 준다. 없으면 useForegroundTask는 아무것도 하지 않는다. */
export const ForegroundContext = createContext<ForegroundLifecycle | null>(null);
