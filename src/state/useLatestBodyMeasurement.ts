import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { BodyMeasurement } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type LatestBodyResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** `measurement`가 없으면 측정 기록이 없다 */
  | { status: 'ready'; measurement: BodyMeasurement | undefined };

const LOADING: LatestBodyResult = { status: 'loading' };

/** 홈 블록 ④ 최근 체중: `measuredOn`이 가장 최근인 살아 있는 측정 1건 (T5 6.3.1절 #4) */
export function useLatestBodyMeasurement(): { result: LatestBodyResult; retry: () => void } {
  const { bodyMeasurements } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<LatestBodyResult> => {
      try {
        return { status: 'ready', measurement: await bodyMeasurements.getLatest() };
      } catch (error) {
        console.error('[home] 최근 체중 조회 실패', error);
        return { status: 'error' };
      }
    },
    [bodyMeasurements, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
