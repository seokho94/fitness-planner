import { useEffect, useState } from 'react';

/** 현재 시각(ms)을 `intervalMs`마다 다시 읽는다. 경과·남은 시간은 매번 이 값으로 다시 계산한다(IA 5.3절) */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
